import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCsv, parseCsvWithHeader } from "../src/parse-csv.ts";

// parseCsvWithHeader returns null-prototype records and deepStrictEqual compares
// prototypes, so expected records are built the same way.
const rec = (o: Record<string, string>): Record<string, string> =>
	Object.assign(Object.create(null), o);

// ---------------------------------------------------------------------------
// Basic parsing
// ---------------------------------------------------------------------------

test("single row, single field", () => {
	assert.deepStrictEqual(parseCsv("hello"), [["hello"]]);
});

test("single row, multiple fields", () => {
	assert.deepStrictEqual(parseCsv("a,b,c"), [["a", "b", "c"]]);
});

test("single row, multiple fields, trailing new line", () => {
	assert.deepStrictEqual(parseCsv("a,b,c\n"), [["a", "b", "c"]]);
});

test("single row, multiple fields, trailing new lines", () => {
	// Two trailing newlines: the first terminates the data row,
	// the second produces an empty row (only a single trailing
	// newline is consumed as a row terminator).
	assert.deepStrictEqual(parseCsv("a,b,c\n\n"), [["a", "b", "c"], [""]]);
});

test("multiple rows", () => {
	assert.deepStrictEqual(parseCsv("a,b\nc,d"), [
		["a", "b"],
		["c", "d"],
	]);
});

test("three columns, three rows", () => {
	assert.deepStrictEqual(parseCsv("1,2,3\n4,5,6\n7,8,9"), [
		["1", "2", "3"],
		["4", "5", "6"],
		["7", "8", "9"],
	]);
});

// ---------------------------------------------------------------------------
// Empty / edge inputs
// ---------------------------------------------------------------------------

test("empty string returns empty array", () => {
	assert.deepStrictEqual(parseCsv(""), []);
});

test("single newline returns one empty row", () => {
	// A newline produces one row with an empty field; the trailing
	// newline does not produce a second row (same as trailing-LF behavior).
	assert.deepStrictEqual(parseCsv("\n"), [[""]]);
});

test("only commas", () => {
	assert.deepStrictEqual(parseCsv(",,,"), [["", "", "", ""]]);
});

test("only commas with newline", () => {
	assert.deepStrictEqual(parseCsv(",,\n,,"), [
		["", "", ""],
		["", "", ""],
	]);
});

test("single field with spaces", () => {
	assert.deepStrictEqual(parseCsv("  hello  "), [["  hello  "]]);
});

// ---------------------------------------------------------------------------
// Trailing newlines
// ---------------------------------------------------------------------------

test("trailing LF does not produce extra empty row", () => {
	assert.deepStrictEqual(parseCsv("a,b\n"), [["a", "b"]]);
});

test("trailing CRLF does not produce extra empty row", () => {
	assert.deepStrictEqual(parseCsv("a,b\r\n"), [["a", "b"]]);
});

test("two trailing newlines produce one extra empty row", () => {
	assert.deepStrictEqual(parseCsv("a,b\n\n"), [["a", "b"], [""]]);
});

// ---------------------------------------------------------------------------
// Line endings
// ---------------------------------------------------------------------------

test("LF line endings", () => {
	assert.deepStrictEqual(parseCsv("a\nb\nc"), [["a"], ["b"], ["c"]]);
});

test("CRLF line endings", () => {
	assert.deepStrictEqual(parseCsv("a\r\nb\r\nc"), [["a"], ["b"], ["c"]]);
});

test("mixed LF and CRLF", () => {
	assert.deepStrictEqual(parseCsv("a\nb\r\nc"), [["a"], ["b"], ["c"]]);
});

// ---------------------------------------------------------------------------
// Quoted fields
// ---------------------------------------------------------------------------

test("basic quoted field", () => {
	assert.deepStrictEqual(parseCsv('"hello"'), [["hello"]]);
});

test("quoted field with comma inside", () => {
	assert.deepStrictEqual(parseCsv('"a,b",c'), [["a,b", "c"]]);
});

test("quoted field with newline inside", () => {
	assert.deepStrictEqual(parseCsv('"line1\nline2",b'), [["line1\nline2", "b"]]);
});

test("quoted field with CRLF inside", () => {
	assert.deepStrictEqual(parseCsv('"line1\r\nline2",b'), [["line1\r\nline2", "b"]]);
});

test("escaped quotes (double-double quotes)", () => {
	assert.deepStrictEqual(parseCsv('"he said ""hi""",b'), [['he said "hi"', "b"]]);
});

test("empty quoted field", () => {
	assert.deepStrictEqual(parseCsv('"",a'), [["", "a"]]);
});

test("field that is only escaped quotes", () => {
	assert.deepStrictEqual(parseCsv('""""'), [['"']]);
});

test("multiple quoted fields in a row", () => {
	assert.deepStrictEqual(parseCsv('"a","b","c"'), [["a", "b", "c"]]);
});

test("quoted and unquoted fields mixed", () => {
	assert.deepStrictEqual(parseCsv('a,"b",c'), [["a", "b", "c"]]);
});

test("quoted field with only spaces", () => {
	assert.deepStrictEqual(parseCsv('"  "'), [["  "]]);
});

test("multiline quoted field spanning multiple lines", () => {
	const csv = '"first\nsecond\nthird",other';
	assert.deepStrictEqual(parseCsv(csv), [["first\nsecond\nthird", "other"]]);
});

// ---------------------------------------------------------------------------
// Whitespace handling
// ---------------------------------------------------------------------------

test("spaces around fields are preserved (not trimmed)", () => {
	assert.deepStrictEqual(parseCsv(" a , b , c "), [[" a ", " b ", " c "]]);
});

test("space before quote keeps field unquoted (RFC 4180)", () => {
	// A `"` only opens quoted mode at the very start of a field. A leading
	// space means we're no longer at field-start, so the quote is treated
	// as a literal character and the whole run is preserved verbatim.
	assert.deepStrictEqual(parseCsv(' "a" , "b" '), [[' "a" ', ' "b" ']]);
});

// ---------------------------------------------------------------------------
// Custom delimiter
// ---------------------------------------------------------------------------

test("semicolon delimiter", () => {
	assert.deepStrictEqual(parseCsv("a;b;c", { delimiter: ";" }), [["a", "b", "c"]]);
});

test("tab delimiter", () => {
	assert.deepStrictEqual(parseCsv("a\tb\tc", { delimiter: "\t" }), [["a", "b", "c"]]);
});

test("pipe delimiter", () => {
	assert.deepStrictEqual(parseCsv("a|b|c", { delimiter: "|" }), [["a", "b", "c"]]);
});

test("semicolon delimiter with quoted fields", () => {
	assert.deepStrictEqual(parseCsv('"a;b";c', { delimiter: ";" }), [["a;b", "c"]]);
});

test("tab delimiter with multiple rows", () => {
	assert.deepStrictEqual(parseCsv("a\tb\nc\td", { delimiter: "\t" }), [
		["a", "b"],
		["c", "d"],
	]);
});

test("custom delimiter does not treat comma as separator", () => {
	assert.deepStrictEqual(parseCsv("a,b;c,d", { delimiter: ";" }), [["a,b", "c,d"]]);
});

// ---------------------------------------------------------------------------
// Real-world CSV
// ---------------------------------------------------------------------------

test("header + data rows", () => {
	const csv = "name,age,city\nAlice,30,Prague\nBob,25,Brno";
	assert.deepStrictEqual(parseCsv(csv), [
		["name", "age", "city"],
		["Alice", "30", "Prague"],
		["Bob", "25", "Brno"],
	]);
});

test("CSV with quoted fields containing commas and newlines", () => {
	const csv = [
		"id,name,address",
		'1,"Smith, John","123 Main St\nApt 4"',
		'2,"Doe, Jane","456 Oak Ave"',
	].join("\n");
	assert.deepStrictEqual(parseCsv(csv), [
		["id", "name", "address"],
		["1", "Smith, John", "123 Main St\nApt 4"],
		["2", "Doe, Jane", "456 Oak Ave"],
	]);
});

test("European-style CSV (semicolon, CRLF)", () => {
	const csv = 'name;amount;note\r\nAlice;1000;"ok"\r\nBob;2000;"a;b"';
	assert.deepStrictEqual(parseCsv(csv, { delimiter: ";" }), [
		["name", "amount", "note"],
		["Alice", "1000", "ok"],
		["Bob", "2000", "a;b"],
	]);
});

test("TSV (tab-separated values)", () => {
	const csv = "col1\tcol2\tcol3\nval1\tval2\tval3";
	assert.deepStrictEqual(parseCsv(csv, { delimiter: "\t" }), [
		["col1", "col2", "col3"],
		["val1", "val2", "val3"],
	]);
});

// ---------------------------------------------------------------------------
// Edge cases
// ---------------------------------------------------------------------------

test("single empty quoted field", () => {
	// `""` is an empty quoted field — but after closing the quotes,
	// field is empty and row.length is 0, so the flush guard catches it.
	assert.deepStrictEqual(parseCsv('""'), [[""]]);
});

test("row with trailing comma (empty last field)", () => {
	assert.deepStrictEqual(parseCsv("a,b,"), [["a", "b", ""]]);
});

test("row with leading comma (empty first field)", () => {
	assert.deepStrictEqual(parseCsv(",a,b"), [["", "a", "b"]]);
});

test("multiple empty fields", () => {
	assert.deepStrictEqual(parseCsv(",,"), [["", "", ""]]);
});

test("quoted field at end of row", () => {
	assert.deepStrictEqual(parseCsv('a,"b"'), [["a", "b"]]);
});

test("quoted field at start of row", () => {
	assert.deepStrictEqual(parseCsv('"a",b'), [["a", "b"]]);
});

test("many columns", () => {
	const fields = Array.from({ length: 100 }, (_, i) => `f${i}`);
	const csv = fields.join(",");
	assert.deepStrictEqual(parseCsv(csv), [fields]);
});

test("many rows", () => {
	const rows = Array.from({ length: 100 }, (_, i) => `r${i}`);
	const csv = rows.join("\n");
	assert.deepStrictEqual(
		parseCsv(csv),
		rows.map((r) => [r]),
	);
});

test("field with escaped quote at boundaries", () => {
	// Field value is: "hello"
	assert.deepStrictEqual(parseCsv('"""hello"""'), [['"hello"']]);
});

test("consecutive quoted fields with newlines", () => {
	const csv = '"a\nb","c\nd"';
	assert.deepStrictEqual(parseCsv(csv), [["a\nb", "c\nd"]]);
});

test("CRLF inside quoted field followed by LF row separator", () => {
	const csv = '"a\r\nb"\nc';
	assert.deepStrictEqual(parseCsv(csv), [["a\r\nb"], ["c"]]);
});

// ---------------------------------------------------------------------------
// UTF BOM handling
// ---------------------------------------------------------------------------

test("UTF-8 BOM is stripped from input", () => {
	assert.deepStrictEqual(parseCsv("\uFEFFa,b,c"), [["a", "b", "c"]]);
});

test("parseCsvWithHeader: BOM does not corrupt the first header key", () => {
	const csv = "\uFEFFname,age\nAlice,30";
	assert.deepStrictEqual(parseCsvWithHeader(csv), [rec({ name: "Alice", age: "30" })]);
});

// ---------------------------------------------------------------------------
// parseCsvWithHeader
// ---------------------------------------------------------------------------

test("parseCsvWithHeader: basic header + data rows", () => {
	const csv = "name,age,city\nAlice,30,Prague\nBob,25,Brno";
	assert.deepStrictEqual(parseCsvWithHeader(csv), [
		rec({ name: "Alice", age: "30", city: "Prague" }),
		rec({ name: "Bob", age: "25", city: "Brno" }),
	]);
});

test("parseCsvWithHeader: empty input", () => {
	assert.deepStrictEqual(parseCsvWithHeader(""), []);
});

test("parseCsvWithHeader: header only, no data rows", () => {
	assert.deepStrictEqual(parseCsvWithHeader("name,age,city\n"), []);
});

test("parseCsvWithHeader: ragged rows (fewer fields than headers)", () => {
	const csv = "a,b,c\n1,2\n4";
	assert.deepStrictEqual(parseCsvWithHeader(csv), [
		rec({ a: "1", b: "2", c: "" }),
		rec({ a: "4", b: "", c: "" }),
	]);
});

test("parseCsvWithHeader: custom delimiter", () => {
	const csv = "name;age\nAlice;30";
	assert.deepStrictEqual(parseCsvWithHeader(csv, { delimiter: ";" }), [
		rec({ name: "Alice", age: "30" }),
	]);
});

test("parseCsvWithHeader: quoted header names", () => {
	const csv = '"First Name","Last Name"\nJohn,Doe';
	assert.deepStrictEqual(parseCsvWithHeader(csv), [
		rec({ "First Name": "John", "Last Name": "Doe" }),
	]);
});

// ---------------------------------------------------------------------------
// Lone CR line endings
// ---------------------------------------------------------------------------

test("lone CR line endings", () => {
	assert.deepStrictEqual(parseCsv("a\rb\rc"), [["a"], ["b"], ["c"]]);
});

test("lone CR mixed with LF and CRLF", () => {
	assert.deepStrictEqual(parseCsv("a\rb\nc\r\nd"), [["a"], ["b"], ["c"], ["d"]]);
});

test("lone CR inside quoted field is preserved as literal", () => {
	assert.deepStrictEqual(parseCsv('"a\rb",c'), [["a\rb", "c"]]);
});

// ---------------------------------------------------------------------------
// Quote-at-field-start semantics (RFC 4180)
// ---------------------------------------------------------------------------

test("stray quote in unquoted field is preserved as literal", () => {
	assert.deepStrictEqual(parseCsv('a"b,c"d'), [['a"b', 'c"d']]);
});

test("unquoted field ending in a bare quote preserves the quote", () => {
	// Previously: the trailing `"` entered quoted mode and got silently
	// consumed at EOF. Now it's literal content in an unquoted field.
	assert.deepStrictEqual(parseCsv('a"'), [['a"']]);
});

// ---------------------------------------------------------------------------
// Delimiter validation
// ---------------------------------------------------------------------------

test("delimiter validation: empty string throws", () => {
	assert.throws(() => parseCsv("a,b,c", { delimiter: "" }), TypeError);
});

test("delimiter validation: multi-character throws", () => {
	assert.throws(() => parseCsv("a||b", { delimiter: "||" }), TypeError);
});

test("delimiter validation: double quote throws", () => {
	assert.throws(() => parseCsv("a,b", { delimiter: '"' }), TypeError);
});

test("delimiter validation: LF throws", () => {
	assert.throws(() => parseCsv("a,b", { delimiter: "\n" }), TypeError);
});

test("delimiter validation: CR throws", () => {
	assert.throws(() => parseCsv("a,b", { delimiter: "\r" }), TypeError);
});

// ---------------------------------------------------------------------------
// Strict mode
// ---------------------------------------------------------------------------

test("non-strict: unterminated quoted field closes at EOF", () => {
	assert.deepStrictEqual(parseCsv('"abc'), [["abc"]]);
});

test("strict: unterminated quoted field throws", () => {
	assert.throws(
		() => parseCsv('"abc', { strict: true }),
		(e: unknown) => e instanceof SyntaxError && e.message.includes("unterminated"),
	);
});

test("non-strict: content after closing quote is concatenated", () => {
	assert.deepStrictEqual(parseCsv('"hello"world,b'), [["helloworld", "b"]]);
});

test("strict: content after closing quote throws", () => {
	assert.throws(
		() => parseCsv('"hello"world,b', { strict: true }),
		(e: unknown) => e instanceof SyntaxError && e.message.includes("closing quote"),
	);
});

test("non-strict: unescaped quote in unquoted field is preserved", () => {
	assert.deepStrictEqual(parseCsv('a"b,c'), [['a"b', "c"]]);
});

test("strict: unescaped quote in unquoted field throws", () => {
	assert.throws(
		() => parseCsv('a"b,c', { strict: true }),
		(e: unknown) => e instanceof SyntaxError && e.message.includes("unescaped"),
	);
});

test("strict: valid CSV parses identically to non-strict", () => {
	const csv = 'a,b,c\n"quoted, value",2,3\n4,5,6\n';
	assert.deepStrictEqual(
		parseCsv(csv, { strict: true }),
		parseCsv(csv),
	);
});

// ---------------------------------------------------------------------------
// parseCsvWithHeader: null-prototype records
// ---------------------------------------------------------------------------

test("parseCsvWithHeader: records have null prototype", () => {
	const result = parseCsvWithHeader("a,b\n1,2");
	assert.deepStrictEqual(Object.getPrototypeOf(result[0]), null);
});

test("parseCsvWithHeader: header names that shadow Object.prototype", () => {
	// Header names like `toString` or `__proto__` become literal own
	// properties; no inherited prototype methods leak through.
	const result = parseCsvWithHeader("__proto__,toString,constructor\nx,y,z");
	// biome-ignore lint/suspicious/noProto: reads the own "__proto__" key of a null-prototype record
	assert.deepStrictEqual(result[0]?.__proto__, "x");
	assert.deepStrictEqual(result[0]?.toString, "y");
	assert.deepStrictEqual(result[0]?.constructor, "z");
});

test("parseCsvWithHeader: records are JSON-serializable", () => {
	const result = parseCsvWithHeader("a,b\n1,2");
	assert.deepStrictEqual(JSON.stringify(result), '[{"a":"1","b":"2"}]');
});

// ---------------------------------------------------------------------------
// parseCsvWithHeader: ragged rows and duplicate headers
// ---------------------------------------------------------------------------

test("parseCsvWithHeader: rows with more fields than header drop extras", () => {
	// Non-strict: silently drop the overflow (backwards-compatible).
	const result = parseCsvWithHeader("a,b\n1,2,3,4");
	assert.deepStrictEqual(result, [rec({ a: "1", b: "2" })]);
});

test("parseCsvWithHeader strict: row with more fields than header throws", () => {
	assert.throws(
		() => parseCsvWithHeader("a,b\n1,2,3,4", { strict: true }),
		(e: unknown) => e instanceof SyntaxError && e.message.includes("fields"),
	);
});

test("parseCsvWithHeader strict: row with fewer fields than header throws", () => {
	assert.throws(
		() => parseCsvWithHeader("a,b,c\n1,2", { strict: true }),
		(e: unknown) => e instanceof SyntaxError && e.message.includes("fields"),
	);
});

test("parseCsvWithHeader: duplicate header names collapse (last wins) in non-strict", () => {
	const result = parseCsvWithHeader("a,b,a\n1,2,3");
	assert.deepStrictEqual(result, [rec({ a: "3", b: "2" })]);
});

test("parseCsvWithHeader strict: duplicate header names throw", () => {
	assert.throws(
		() => parseCsvWithHeader("a,b,a\n1,2,3", { strict: true }),
		(e: unknown) => e instanceof SyntaxError && e.message.includes("duplicate"),
	);
});

test("parseCsvWithHeader: generic type narrows keys (compile-time only)", () => {
	const result = parseCsvWithHeader<"name" | "age">(
		"name,age\nAlice,30",
	);
	// Compile-time: `result[0].name` and `result[0].age` are typed `string`.
	assert.deepStrictEqual(result[0]?.name, "Alice");
	assert.deepStrictEqual(result[0]?.age, "30");
});
