// NOTE: string patterns match greedily (e.g. '])' swallows both characters as a single token),
// so anything that pushes or pops the stack must be a single-character regex instead
const typeName = /\p{Uppercase_Letter}[\p{ID_Continue}_$]*(?=\()|(?:(?:Ui|I)nt(?:8|16|32|64)Array|Float(32|64)Array|ArrayBuffer|DataView|Number|String|Boolean|BigInt|Object|Array|RegExp|Buffer|(?:Async)?(?:Generator)?Function|Symbol|Date|Promise|(?:Range|Type|Syntax|Eval|Aggregate|Reference|URI)?Error|URL|URLSearchParams|Map|Set|Iterator|WeakMap|WeakSet|FinalizationRegistry|Proxy|DOMException|AbortController|AbortSignal|Event|EventTarget|Text(?:En|De)coder|TransformStream(?:DefaultController)?|WritableStream(?:Default(?:Controller|Writer))?|ReadableStream(?:Default(?:Controller|Reader)|BYOBRe(?:ader|quest))?|ReadableByteStreamController|(?:ByteLength|Count)QueuingStrategy|Text(?:En|De)coderStream|(?:C|Dec)ompressionStream|BroadcastChannel|Message(?:Channel|Port|Event)|Blob|File|Performance(?:Entry|Mark|Measure|Observer(?:EntryList)?|ResourceTiming|FormData|Headers|Request|Response)?|WebSocket|SharedArrayBuffer|Navigator|Crypto(?:Key)?|SubtleCrypto|CustomEvent|Math|Atomics|WebAssembly|Reflect|Intl)(?![\p{ID_Continue}_$])/yu
const styles = {
	base: CodeAreaStyle(`color: #d4d4d4`),
	comment: CodeAreaStyle(`color: #6a9955`),
	string: CodeAreaStyle(`color: #ce9178`),
	keyword: CodeAreaStyle(`color: #c586c0`),
	modifier: CodeAreaStyle(`color: #569cd6`),
	number: CodeAreaStyle(`color: #b5cea8`),
	type: CodeAreaStyle(`color: #4ec9b0`),
	method: CodeAreaStyle(`color: #dcdcaa`),
	identifier: CodeAreaStyle(`color: #9cdcfe`),
	const: CodeAreaStyle(`color: #4fc1ff`),
	label: CodeAreaStyle(`color: #c8c8c8`),
	brackets: [CodeAreaStyle(`color: #ffd700`), CodeAreaStyle(`color: #da70d6`), CodeAreaStyle(`color: #179fff`)],
	regexp: CodeAreaStyle(`color: #d16969`),
	invalid: CodeAreaStyle(`color: #d4d4d4; text-decoration: 1.5px #ff6060 wavy underline`)
}, patterns = {
	expectBraces: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/\(/y, stack => (stack[stack.length-1] = patterns.default, stack.push(patterns.expectBlock, patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack[stack.length-1] = patterns.default, null),
	],
	expectFor: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/await(?![\p{ID_Continue}_$])/yu, styles.keyword,
		/\(/y, stack => (stack[stack.length-1] = patterns.default, stack.push(patterns.expectForBlock, patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack[stack.length-1] = patterns.default, null),
	],
	default: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		/[\p{ID_Start}_$][\p{ID_Continue}_$]*\s*:/yu, (stack, t) => /^default\s*:/.test(t) ? styles.keyword : styles.label,
		/(if|while|with|catch|switch)(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.expectBraces, styles.keyword),
		/for(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.expectFor, styles.keyword),
		/(else|try|finally|do|default|break|continue|debugger)(?![\p{ID_Continue}_$])/yu, styles.keyword,
		/case(?![\p{ID_Continue}_$])/yu, stack => (stack.push(patterns.caseEnd, patterns.expectExpression), styles.keyword),
		/import(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.import, styles.keyword),
		/export(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.export, styles.keyword),
		/return(?![\p{ID_Continue}_$])/yu, stack => (stack.push(patterns.expectOptionalExpression), styles.keyword),
		/(throw|await)(?![\p{ID_Continue}_$])/yu, stack => (stack.push(patterns.expectExpression), styles.keyword),
		/(let|const|var)(?![\p{ID_Continue}_$])/yu, stack => (stack.push(patterns.expectExpression), styles.modifier),
		/async(?![\p{ID_Continue}_$])/yu, styles.modifier,
		/function(?![\p{ID_Continue}_$])/yu, stack => (stack.push(patterns.function), styles.modifier),
		/class(?![\p{ID_Continue}_$])/yu, stack => (stack.push(patterns.class, patterns.type), styles.modifier),
		/{/y, stack => (stack.push(patterns.default), styles.brackets[(stack.length-1)%styles.brackets.length]),
		/}/y, stack => (stack.pop(), styles.brackets[stack.length%styles.brackets.length]),
		/[!+\-~]/y, stack => (stack.push(patterns.expectExpression), styles.base),
		/\s+/y, null,
		null, stack => (stack.push(patterns.expectExpression), null)
	],
	import: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/(from|as)(?![\p{ID_Continue}_$])/yu, styles.keyword,
		/#?[\p{ID_Start}_$][\p{ID_Continue}_$]*/yu, styles.identifier,
		'*,', styles.base,
		/{/y, stack => (stack.push(patterns.importNames), styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack[stack.length-1] = patterns.default, null)
	],
	importNames: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/(as|default)(?![\p{ID_Continue}_$])/yu, styles.keyword,
		/#?[\p{ID_Start}_$][\p{ID_Continue}_$]*/yu, styles.identifier,
		/"([^"\\]|\\[^])*("|$)|'([^'\\]|\\[^])*('|$)/y, styles.string,
		',', styles.base,
		/}/y, stack => (stack.pop(), styles.brackets[stack.length%styles.brackets.length]),
		/[^]/y, styles.invalid
	],
	export: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/default(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.default, stack.push(patterns.expectExpression), styles.keyword),
		/\*/y, stack => (stack[stack.length-1] = patterns.import, styles.base),
		/{/y, stack => (stack[stack.length-1] = patterns.exportFrom, stack.push(patterns.importNames), styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack[stack.length-1] = patterns.default, null)
	],
	exportFrom: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/from(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.default, styles.keyword),
		null, stack => (stack[stack.length-1] = patterns.default, null)
	],
	// sits below the expression of a `case`, see ':' in afterExpression
	caseEnd: [
		null, stack => (stack.pop(), null)
	],
	// used for correctly matching regex and objects
	expectExpression: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment, '\v\f\t\r\n ', null,
		typeName, stack => (stack[stack.length-1] = patterns.afterExpression, styles.type),
		/"([^"\\]|\\[^])*("|$)|'([^'\\]|\\[^])*('|$)/y, stack => (stack[stack.length-1] = patterns.afterExpression, styles.string),
		/`([^$`\\]|\\[^]|\$(?!{))*/y, stack => (stack[stack.length-1] = patterns.afterExpression, stack.push(patterns.tstr), styles.string),
		/(-?Infinity|NaN|(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?)[\p{ID_Continue}_$]*/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.number),
		/{/y, stack => (stack[stack.length-1] = patterns.afterExpression, stack.push(patterns.object), styles.brackets[(stack.length-1)%styles.brackets.length]),
		/\/(?![*\/])([^\\\/[\r\n]|\\[^\r\n]?|\[([^\]\\\r\n]|\\[^\r\n]?)*\]?)+(\/[a-zA-Z]*|(?=[\r\n]|$))/y, stack => (stack[stack.length-1] = patterns.afterExpression, styles.regexp),
		/new(?![\p{ID_Continue}_$])\s*/yu, stack => (stack[stack.length-1] = patterns.afterExpression, stack.push(patterns.type), styles.keyword),
		/class(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.afterExpression, stack.push(patterns.class, patterns.type), styles.modifier),
		/function(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.afterExpression, stack.push(patterns.function), styles.modifier),
		/async(?![\p{ID_Continue}_$]|\s*[=.,;:)\]}])/yu, styles.modifier,
		/await(?![\p{ID_Continue}_$])/yu, styles.keyword,
		/yield(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.expectOptionalExpression, styles.keyword),
		/\+\+|--/y, styles.base,
		/(typeof|void|delete|var|let|const)(?![\p{ID_Continue}_$])/yu, styles.modifier,
		/(this|super|null|true|false|undefined)(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.modifier),
		/#?[\p{ID_Start}_$][\p{ID_Continue}_$]*(?=\s*[(`])/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.method),
		/[A-Z_][A-Z0-9_]+(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.const),
		/#?[\p{ID_Start}_$][\p{ID_Continue}_$]*/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.identifier),
		/[\(\[]/y, stack => (stack[stack.length-1] = patterns.afterExpression, stack.push(patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		/[\])]/y, stack => (stack.pop(), styles.brackets[stack.length%styles.brackets.length]),
		null, stack => (stack[stack.length-1] = patterns.afterExpression, null),
	],
	// after return & yield, where a newline ends the expression
	expectOptionalExpression: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment, '\v\f\t ', null,
		/(?=[\r\n])/y, stack => (stack[stack.length-1] = patterns.afterExpression, null),
		null, stack => (stack[stack.length-1] = patterns.expectExpression, null)
	],
	// after a dot, where keywords are ordinary names
	property: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		typeName, stack => (stack[stack.length-1] = patterns.afterExpression, styles.type),
		/#?[\p{ID_Start}_$][\p{ID_Continue}_$]*(?=\s*[(`])/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.method),
		/[A-Z_][A-Z0-9_]+(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.const),
		/#?[\p{ID_Start}_$][\p{ID_Continue}_$]*/yu, stack => (stack[stack.length-1] = patterns.afterExpression, styles.identifier),
		null, stack => (stack[stack.length-1] = patterns.expectExpression, null)
	],
	afterExpression: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment, '\v\f\t ', null,
		/\+\+|--/y, styles.base,
		/(of|in|with)(?![\p{ID_Continue}_$])/yu, stack => (stack[stack.length-1] = patterns.expectExpression, styles.keyword),
		/[\(\[]/y, stack => (stack.push(patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		/[\)\]]/y, stack => (stack.pop(),styles.brackets[stack.length%styles.brackets.length]),
		/`([^$`\\]|\\[^]|\$(?!{))*/y, stack => (stack.push(patterns.tstr), styles.string),
		/(?=})/y, stack => (stack[stack.length-2] == patterns.tstr ? stack[stack.length-1] = patterns.tstr2 : stack.pop(), null),
		// newline followed by an operator continues the expression
		/[\r\n]\s*(?=[?:.&|^%<>=]|\+(?!\+)|-(?!-)|\/(?![*\/])|(in|instanceof)(?![\p{ID_Continue}_$]))/yu, styles.base,
		/[\r\n]\s*/y, stack => (stack[stack.length-2] == patterns.default || stack[stack.length-2] == patterns.object ? stack.pop() : 0, styles.base),
		/;/y, stack => stack[stack.length-2] == patterns.default || stack[stack.length-2] == patterns.object ? (stack.pop(), styles.base) : stack[stack.length-2] == patterns.expectForBlock ? (stack[stack.length-1] = patterns.expectExpression, styles.base) : styles.invalid,
		',', (stack, t) => stack[stack.length-2] == patterns.object ? (stack.pop(), styles.base) : (stack[stack.length-1] = patterns.expectExpression, styles.base),
		/=>/y, stack => (stack[stack.length-1] = patterns.expectExpression, stack.push(patterns.arrowBody), styles.modifier),
		/\.\.\./y, stack => (stack[stack.length-1] = patterns.expectExpression, styles.base),
		/\./y, stack => (stack[stack.length-1] = patterns.property, styles.base),
		/:/y, stack => (stack[stack.length-2] == patterns.caseEnd ? (stack.pop(), stack.pop()) : stack[stack.length-1] = patterns.expectExpression, styles.base),
		/([*|&=!?])\1=?|[+\-\/%^<>*]=?|[!~?=|&]/y, stack => (stack[stack.length-1] = patterns.expectExpression, styles.base),
		/instanceof(?![\p{ID_Continue}_$])\s*/yu, stack => (stack[stack.length-1] = patterns.afterExpression, stack.push(patterns.type), styles.keyword),
		/(?={)/y, stack => stack[stack.length-2] == patterns.default || stack[stack.length-2] == patterns.object || stack[stack.length-2] == patterns.class ? (stack.pop(), null) : (stack.push(patterns.invalid1), null),
		/[^]/y, stack => (stack[stack.length-1] = patterns.expectExpression, styles.invalid),
	],
	invalid1: [
		/[^]/y, stack => (stack.pop(), styles.invalid)
	],
	object: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment, '\v\f\t ', null,
		/static(?![\p{ID_Continue}_$]|\s*[(=:,;}])/yu, stack => (stack.push(patterns.expectBlock), styles.modifier),
		/(get|set|async)(?![\p{ID_Continue}_$]|\s*[(=:,;}])/yu, styles.modifier,
		/"([^"\\]|\\[^])*("|$)|'([^'\\]|\\[^])*('|$)/y, styles.string,
		/\.\.\./y, stack => (stack.push(patterns.expectExpression), styles.base),
		/\*?#?[\p{ID_Start}_$][\p{ID_Continue}_$]*(?=\s*[(`])/yu, styles.method,
		/[A-Z_][A-Z0-9_]+(?![\p{ID_Continue}_$])/yu, styles.const,
		/#?[\p{ID_Start}_$][\p{ID_Continue}_$]*/yu, styles.identifier,
		/((\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?)[\p{ID_Continue}_$]*/yu, styles.number,
		/\[/y, stack => (stack.push(patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		/\(/y, stack => (stack.push(patterns.expectBlock, patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		/}/y, stack => (stack.pop(), styles.brackets[stack.length%styles.brackets.length]),
		/[:=]/y, stack => (stack.push(patterns.expectExpression), styles.base),
		',;', styles.base
	],
	expectBlock: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/{/y, stack => (stack[stack.length-1] = patterns.default, styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack.pop(), null),
	],
	// same as expectBlock, but a distinct state so that afterExpression can tell it's in a for(;;) head
	expectForBlock: [
		null, stack => (stack[stack.length-1] = patterns.expectBlock, null)
	],
	arrowBody: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/{/y, stack => (stack[stack.length-2] = patterns.afterExpression, stack[stack.length-1] = patterns.default, styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack.pop(), null),
	],
	function: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/\*/y, styles.modifier,
		/[\p{ID_Start}_$][\p{ID_Continue}_$]*/yu, styles.method,
		/\(/y, stack => (stack[stack.length-1] = patterns.expectBlock, stack.push(patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack.pop(), null)
	],
	class: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment,
		'\v\f\t\r\n ', null,
		/extends(?![\p{ID_Continue}_$])/yu, stack => (stack.push(patterns.afterExpression, patterns.type), styles.modifier),
		/{/y, stack => (stack[stack.length-1] = patterns.object, styles.brackets[(stack.length-1)%styles.brackets.length]),
		null, stack => (stack.pop(), null)
	],
	tstr: [
		/([^$`\\]|\\[^]|\$(?!{))+/y, styles.string,
		/\$\{/y, stack => (stack.push(patterns.expectExpression), styles.brackets[(stack.length-1)%styles.brackets.length]),
		/`/y, stack => (stack.pop(), styles.string)
	],
	tstr2: [
		/}/y, stack => (stack.pop(), styles.brackets[stack.length%styles.brackets.length])
	],
	type: [
		/\/\/[^\n]*|\/\*([^*]|\*(?!\/))*(\*\/|$)/y, styles.comment, '\v\f\t ', null,
		/(?=(class|function)(?![\p{ID_Continue}_$]))/yu, stack => (stack.pop(), stack[stack.length-1] = patterns.expectExpression, null),
		/(?!extends(?![\p{ID_Continue}_$]))([\p{ID_Start}_$][\p{ID_Continue}_$]*)/yu, stack => (stack.pop(), styles.type),
		null, stack => (stack.pop(), null)
	]
}
export default patterns.default