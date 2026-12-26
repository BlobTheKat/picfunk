{
	const SAFARI = CSS.supports('-webkit-backdrop-filter', 'none')
	const styles = new Map(), sheet = new CSSStyleSheet(), gsheet = new CSSStyleSheet()
	gsheet.insertRule(`code-area{user-select:none !important;-webkit-user-select:none !important;position:relative !important;tab-size:2;box-sizing:border-box !important;-webkit-tap-highlight-color:#0000 !important;text-size-adjust: none !important;-webkit-text-size-adjust: none !important;touch-action: pan-y !important;display:grid !important;white-space:pre-wrap !important;font-family:monospace;overflow:auto !important;overflow-wrap:break-word !important;word-wrap:break-word !important;line-height:1.2;scrollbar-width:0;--max-line-width:100%;grid-template-columns:minmax(auto,var(--max-line-width));--min-gutter:0}`, 0)
	gsheet.insertRule('code-area::-webkit-scrollbar{display: none}', 1)
	document.adoptedStyleSheets.push(gsheet)
	sheet.insertRule('textarea{--highlight:#8888;z-index:1;padding:0;padding-left:max(1ch,var(--min-gutter) * 1ch);margin:0;inset:0;border:none;outline:none;background:none;font:inherit;color:#0000;resize:none;caret-color:#999;white-space:pre-wrap;tab-size:inherit;box-sizing:border-box;-webkit-tap-highlight-color:#0000;text-size-adjust: none;-webkit-text-size-adjust: none;overflow-wrap:inherit;word-wrap:inherit;touch-action:pan-y;overflow:clip;grid-area:1/1}', 0)
	sheet.insertRule('::selection{background:var(--highlight);}',1)
	sheet.insertRule('div{min-height:1lh}',2)
	sheet.insertRule('label{box-sizing:border-box;position:absolute;left:0;width:calc(var(--g) + 0.25lh);display:block;white-space:pre;color:#808080;padding-right:0.25lh;clip-path:polygon(0 0, calc(100% - 0.25lh) 0, 100% 50%, calc(100% - 0.25lh) 100%, 0 100%);z-index:2;cursor:pointer;counter-increment:l}',3)
	sheet.insertRule('label::before{content:counter(l);display:inline-block;width:var(--g);text-align:right}',4)
	sheet.insertRule('main{grid-area:1/1;--g:max(1ch,var(--min-gutter) * 1ch);padding-left:var(--g)}',5)
	sheet.insertRule('label[data-message]:hover::after{content:attr(data-message);display:inline-block;padding-left:0.5lh;white-space:pre-wrap;vertical-align:top;width:calc(100% - var(--g) - 0.25lh)}',6)
	sheet.insertRule('label[data-message]:hover{width:100%;z-index:3;padding:var(--hover-padding)}',7)
	const p = document.createElement('p')
	globalThis.CodeAreaStyle = s => {
		if(typeof s == 'object') Object.assign(p.style, s), s = p.getAttribute('style'), p.style=''
		let cl = styles.get(s)
		if(cl === undefined) styles.set(s, cl = Symbol.for('c'+styles.size)), sheet.insertRule(`.${cl.description}{${s}}`, styles.size+2)
		return cl
	}
	// Limits for badly written languages: consecutive zero-width matches, and characters in the stack
	const MAX_ZERO_WIDTH = 100, MAX_STACK = 65536
	// How many different stacks to remember, and how many results that depend on the token for each
	const MAX_NODES = 100000, MAX_TOKENS = 1000
	const isRegex = r => typeof r == 'string' || r instanceof RegExp || typeof r?.regex == 'string'
	const toRegex = r => {
		const {source, flags = ''} = typeof r == 'string' ? {source: r, flags: 'u'} : r instanceof RegExp ? r : {source: r.regex, flags: r.flags}
		return new RegExp(source, flags.replace('y', '')+'y')
	}
	const encode = t => t.replace(/[\n\r\u2028\u2029\0]/g, '\x01')
	/* Finds which ASCII characters a regex could match at, so that most of a state's rules can be skipped without
	running them. Returns an array of 128 booleans, or null for "don't know, always try it" */
	const firstChars = ({source, flags}) => {
		if(flags.includes('v')) return null
		const f = flags.replace(/[gy]/g, '')
		let p = 0
		const atom = /\\(?:[pP]\{[^}]*\}|u\{[^}]*\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|c[A-Za-z]|[^])|\[(?:\\[^]|[^\]\\])*\]|[^]/y
		const quantifier = /(?:[*+?]|\{(\d+)(?:,\d*)?\})\??/y
		// These return {set, empty}. empty: could match without consuming a character
		const alternatives = () => {
			const a = sequence()
			while(source[p] == '|'){
				p++
				const b = sequence()
				a.empty ||= b.empty
				a.set = a.set.map((x, i) => x || b.set[i])
			}
			return a
		}
		const sequence = () => {
			let set = Array(128).fill(false), only = null, empty = true, start = true
			while(p < source.length && source[p] != '|' && source[p] != ')'){
				let a = null, look = false
				if(source[p] == '^' || source[p] == '$'){ p++; continue }
				if(source[p] == '('){
					const [open] = /^\((?:\?(?:[:=!]|<[=!]|<[^>]*>))?/.exec(source.slice(p))
					if(source[p+1] == '?' && open == '(') throw null // unknown syntax
					p += open.length
					a = alternatives()
					if(source[p++] != ')') throw null
					if(open == '(?!' || open == '(?<!' || open == '(?<=') continue
					look = open == '(?='
				}else{
					atom.lastIndex = p
					const [t] = atom.exec(source)
					p += t.length
					if(t == '\\b' || t == '\\B') continue
					if(/^\\[1-9k]/.test(t)) throw null
					const re = new RegExp(`^${t}$`, f.includes('s') ? f : f+'s')
					a = {set: Array.from({length: 128}, (_, i) => re.test(String.fromCharCode(i))), empty: false}
				}
				quantifier.lastIndex = p
				const q = quantifier.exec(source)
				if(q) p += q[0].length, a.empty ||= q[0][0] == '*' || q[0][0] == '?' || q[1] == 0
				if(look){
					// A lookahead restricts the first character only if nothing was consumed before it
					if(start && !a.empty) only = only ? only.map((x, i) => x && a.set[i]) : a.set
					continue
				}
				if(empty) set = set.map((x, i) => x || a.set[i])
				empty &&= a.empty; start = false
			}
			if(only) set = only.map((x, i) => x && (empty || set[i])), empty = false
			return {set, empty}
		}
		try{
			const {set, empty} = alternatives()
			return empty || p < source.length ? null : set
		}catch(e){ if(e) throw e; return null }
	}
	// The rules of a state. at(c) gives the ones that could match at a character
	class Rules{
		#byChar = []
		constructor(rules){ this.all = rules.map(rule => [rule, firstChars(rule.input)]) }
		at(c){
			if(c > 127) c = 128
			return this.#byChar[c] ??= this.all.filter(([, f]) => !f || c == 128 || f[c]).map(([rule]) => rule)
		}
	}
	/* Stacks are immutable linked lists. Equal stacks are the same object, so comparing them is just ===
	Since a rule always does the same thing to the same stack, the result is remembered in `edges`
	(by rule), or `tokenEdges` if it also depends on the token.
	This means that a stack regex only runs the first time that a rule is used on some stack */
	class Stack{
		children = new Map(); edges = []; tokenEdges = new Map()
		constructor(lang, frame, parent){
			this.lang = lang; this.frame = frame; this.parent = parent
			this.size = parent ? parent.size + frame.length + 1 : 0
			this.rules = lang.states.get(frame.split(':', 1)[0]) // undefined if the frame is just data
		}
		push(frame){
			let s = this.children.get(frame)
			if(!s){
				if(this.lang.nodes.length >= MAX_NODES) this.lang.forget()
				this.children.set(frame, s = new Stack(this.lang, frame, this))
				this.lang.nodes.push(s)
			}
			return s
		}
		toString(){
			let t = ''
			for(let s = this; s.parent; s = s.parent) t += s.frame + '\n'
			return t
		}
		// Pushes text, topmost frame first
		pushText(text){ return text ? text.replace(/\n$/, '').split('\n').reduceRight((s, frame) => s.push(frame), this) : this }
	}
	class Language{
		nodes = []
		constructor(start, states){
			this.states = states
			this.empty = new Stack(this, '', null)
			this.start = this.empty.pushText(start)
		}
		// Stacks that are still in use keep working
		forget(){
			for(const s of [this.empty, ...this.nodes]) s.children = new Map(), s.edges = [], s.tokenEdges = new Map()
			this.nodes = []
			for(let s = this.start; s.parent; s = s.parent) s.parent.children.set(s.frame, s), this.nodes.push(s)
		}
	}
	const compileRule = ([input, style, action, replacement], id, styles) => {
		const {pop = 0, push = []} = isRegex(action) ? {} : action ?? {}, frames = [push].flat()
		const at = isRegex(action) ? action : null
		const templates = [style, replacement, ...frames].join('\n')
		const usesGroups = templates.includes('$<'), seesToken = !!at?.source.includes('\\0')
		// Returns {stack, style}, or false if the rule doesn't apply
		const run = (stack, groups, token) => {
			let m = null, next = stack
			const fill = t => t.replace(/\$(?:([1-9])|<(\w+)>|\$)/g, (_, n, name) => n ? m?.[n] ?? '' : name ? groups[name] ?? '' : '$')
			if(at){
				const text = stack.toString()
				at.lastIndex = 0
				m = at.exec(seesToken ? text + '\0' + token : text)
				if(!m) return false
				if(replacement != null){
					// Pop the frames that were matched, including one that was only matched partially
					let n = 0, t = fill(replacement)
					while(next.parent && n < m[0].length) n += next.frame.length+1, next = next.parent
					t += text.slice(m[0].length, n)
					// Without a newline at the end, it becomes part of the next frame
					if(t && !t.endsWith('\n') && next.parent) t += next.frame, next = next.parent
					next = t.length > MAX_STACK ? stack : next.pushText(t)
				}
			}else{
				for(let n = pop; n > 0 && next.parent; n--) next = next.parent
				for(const f of frames) next = next.push(fill(f))
			}
			if(next.size > MAX_STACK) next = stack
			if(!next.parent) next = next.push(stack.frame) // never pop the last frame
			return {stack: next, style: style ? styles[fill(style)] ?? null : null}
		}
		return {input, apply(stack, text, start, end){
			if(!usesGroups && !seesToken) return stack.edges[id] ??= run(stack)
			const token = encode(text.slice(start, end)), groups = {}
			input.lastIndex = start
			for(const [k, t] of Object.entries(input.exec(text).groups ?? {})) groups[k] = encode(t ?? '')
			const key = [id, token, ...Object.values(groups)].join('\0'), edges = stack.tokenEdges
			let edge = edges.get(key)
			if(edge === undefined){
				if(edges.size >= MAX_TOKENS) edges.clear()
				edges.set(key, edge = run(stack, groups, token))
			}
			return edge
		}}
	}
	globalThis.CodeAreaRule = (input, style = null, action = null, replacement = null) => {
		const check = (ok, msg) => { if(!ok) throw new TypeError(`code-area rule: ${msg}`) }
		check(input === null || isRegex(input), 'input has to be a regex or null')
		check(style === null || typeof style == 'string', 'style has to be a string or null')
		check(typeof action == 'object' || isRegex(action), 'the action has to be {pop, push} or a stack regex')
		check(replacement === null || (typeof replacement == 'string' && isRegex(action)), 'a replacement has to be a string and needs a stack regex')
		return [toRegex(input ?? ''), style, isRegex(action) ? toRegex(action) : action, replacement]
	}
	globalThis.CodeAreaLanguage = json => {
		const {styles: css = {}, start, states} = typeof json == 'string' ? JSON.parse(json) : json
		if(typeof start != 'string' || !states) throw new TypeError("code-area language: 'start' and 'states' are required")
		const styles = {__proto__: null}, compiled = new Map()
		for(const k in css) styles[k] = CodeAreaStyle(css[k])
		for(const name in states) compiled.set(name, new Rules(states[name].map((r, i) => {
			const where = `(state '${name}', rule ${i+1})`
			try{ r = CodeAreaRule(...r) }catch(e){ throw new e.constructor(`${e.message} ${where}`) }
			const [, style, action, replacement] = r
			if(style && !style.includes('$') && !(style in styles)) console.error(`code-area language: unknown style '${style}' ${where}`)
			for(const frame of [replacement?.split('\n') ?? action?.push ?? []].flat()){
				const state = frame.split(':', 1)[0]
				if(state && !state.includes('$') && !Object.hasOwn(states, state)) console.error(`code-area language: unknown state '${state}' ${where}`)
			}
			return compileRule(r, i, styles)
		})))
		return new Language(start, compiled)
	}
	const PLAIN = CodeAreaLanguage({start: 'text', states: {text: []}})
	// Cloning is faster than creating elements and setting their attributes
	const spans = new Map(), newLine = document.createElement('div')
	newLine.setAttribute('inert', '')
	const newToken = (text, style) => {
		if(!style) return text ? document.createTextNode(text) : document.createComment('')
		let n = spans.get(style)
		if(!n) spans.set(style, n = document.createElement('span')), n.className = style.description
		n = n.cloneNode(false)
		n.textContent = text
		return n
	}
	customElements.define('code-area', globalThis.CodeAreaElement = class CodeAreaElement extends HTMLElement{
		static observedAttributes = (document.addEventListener('selectionchange', () => {
			const el = document.activeElement
			if(!(el instanceof CodeAreaElement)) return
			el.#os = el.#textarea.selectionStart, el.#oe = el.#textarea.selectionEnd
		}), ['value', 'disabled'])
		#language = PLAIN
		#lineStyle = ''; #lineStyle2 = null
		#firstLine = 1
		get firstLine(){ return this.#firstLine }
		set firstLine(a){
			this.#firstLine = Math.floor(+a || 0)
			this.#el.style.counterReset = 'l '+(this.#firstLine-1)
		}
		get visibleLineCount(){ return this.#el.childNodes.length*.5 }
		get highlightColor(){ return this.#textarea.style.getPropertyValue('--highlight')??'#8888' }
		set highlightColor(a){ return this.#textarea.style.setProperty('--highlight', a) }
		get defaultLineStyle(){ return this.#lineStyle2 }
		set defaultLineStyle(cl){
			const old = this.#lineStyle
			this.#lineStyle = cl = (this.#lineStyle2 = typeof cl == 'symbol' ? cl : null) ? cl.description : ''
			if(cl == old) return
			const ch = this.#el.childNodes
			for(let i = ch.length-2; i >= 0; i-=2){
				const c = ch.item(i).classList
				old ? cl ? c.replace(old, cl) : c.remove(old) : cl && c.add(cl)
			}
		}
		setLineStyle(line, style = null, message = null){
			style = typeof style == 'symbol' ? style.description : this.#lineStyle
			const el = this.#el.childNodes.item(Math.floor(line - this.#firstLine)*2)
			if(el){
				el.className = style, typeof message == 'string' ? el.dataset.message = message : delete el.dataset.message
				return true
			}
			return false
		}
		resetAllLineStyles(){
			const ch = this.#el.childNodes
			for(let i = ch.length-2; i >= 0; i-=2){
				const el = ch.item(i)
				el.className = this.#lineStyle, delete el.dataset.message
			}
		}
		getLineStyle(line = 0){
			const cl = this.#el.childNodes.item(Math.floor(line - this.#firstLine)*2)?.classList
			if(!cl || !cl.length) return null
			return Symbol.for(cl.item(0))
		}
		getLineMessage(line = 1){
			const el = this.#el.childNodes.item(Math.floor(line - this.#firstLine)*2)
			if(!el) return null
			return el.dataset.message ?? null
		}
		onlineclick = null
		// null for plain text
		get basePattern(){ return this.#language == PLAIN ? null : this.#language }
		set basePattern(a){
			if(a != null && !(a instanceof Language)) throw new TypeError('basePattern has to be made with CodeAreaLanguage')
			this.#language = a ?? PLAIN
			this.rehighlight()
		}
		#sh = this.attachShadow({mode: 'closed'})
		#el = document.createElement('main')
		#textarea = document.createElement('textarea')
		#codeScheduled = 0
		#rhScheduled = 0
		#os = 0; #oe = 0; #ol = 0
		submitChangeEvent = () => {
			if(!this.#codeScheduled)
				this.#codeScheduled = requestAnimationFrame(() => {
				this.#codeScheduled = 0
				this.onchange?.call(this, this.#textarea.value)
			})
		}
		cancelChangeEvent(){
			if(this.#codeScheduled >= 0){
				cancelAnimationFrame(this.#codeScheduled)
				this.#codeScheduled = 0
			}
		}
		onchange = null
		get disabled(){ return this.#textarea.disabled }
		set disabled(a){ this.#textarea.disabled = a }
		get value(){ return this.#textarea.value }
		set value(a){
			this.#textarea.value = a
			this.rehighlight()
			this.submitChangeEvent()
		}
		get selectionStart(){ return this.#textarea.selectionStart }
		get selectionEnd(){ return this.#textarea.selectionEnd }
		set selectionStart(a){ this.#os = this.#textarea.selectionStart = a }
		set selectionEnd(a){ this.#oe = this.#textarea.selectionEnd = a }
		get selectionAnchor(){ return this.#textarea.selectionDirection=='backward' ? this.selectionEnd : this.#textarea.selectionStart }
		get selectionFocus(){ return this.#textarea.selectionDirection=='backward' ? this.selectionStart : this.#textarea.selectionEnd }
		set selectionAnchor(v){
			const a = this.#textarea
			const bw = a.selectionDirection=='backward', tip = bw ? this.selectionStart : a.selectionEnd
			if(v > tip) a.selectionEnd = v, bw || (a.selectionDirection = 'backward', a.selectionStart = tip)
			else a.selectionStart = v, bw && (a.selectionDirection = 'forward', a.selectionEnd = tip)
		}
		set selectionFocus(v){
			const a = this.#textarea
			const bw = a.selectionDirection=='backward', anc = bw ? this.selectionEnd : a.selectionStart
			if(v > anc) a.selectionEnd = v, bw && (a.selectionDirection = 'forward', a.selectionStart = anc)
			else a.selectionStart = v, bw || (a.selectionDirection = 'backward', a.selectionEnd = anc)
		}
		#redraw(i,oe,ne){
			const v = this.#textarea.value
			// <main> has a <label> and a <div> for each line. The first child of a <div> is the rest of a token from the
			// previous line (or an empty node), then come the tokens that start on this line
			const main = this.#el, prevLine = el => el.previousSibling.previousSibling
			const addLine = next => {
				const lab = document.createElement('label'), el = newLine.cloneNode(false)
				if(this.#lineStyle) lab.className = this.#lineStyle
				el.l = 0
				main.insertBefore(lab, next)
				return main.insertBefore(el, next)
			}
			let e = 0, l = 0, el = main.firstChild?.nextSibling, tok = null
			let stack = this.#language.start
			if(!el){
				el = addLine(null)
				el.append('')
				i = 0
			}else{
				for(let next; (next = el.nextSibling?.nextSibling) && e + el.l < i; el = next) e += el.l
				tok = el.firstChild.nextSibling
				if(tok) for(let next; (next = tok.nextSibling) && e + tok.l <= i; tok = next) e += tok.l
				// step back two tokens, for regexes that look ahead past whitespace,
				// and continue from the stack that was left before them
				for(let n = 0; n < 2; n++){
					let prev = tok?.previousSibling ?? el.firstChild
					if(prev == el.firstChild){
						// prev token will be on prev line!
						if(!prevLine(el)) break
						do el = prevLine(el); while(el.firstChild == el.lastChild && prevLine(el))
						prev = el.lastChild
					}
					tok = prev
					e -= tok.l
				}
				if(tok && tok.previousSibling != el.firstChild) stack = tok.previousSibling.stack
				else if(prevLine(el)) stack = el.stack
				i = e
			}
			l = Math.min(this.#ol-oe, v.length-ne)
			e = l+i; l = this.#ol-e; e = (this.#ol = v.length)-e
			// From here, tok is the old token after the current position, and l is how much old text still has to be
			// removed. l < 0 while the new text hasn't caught up with it. If l == 0, the remaining text is unchanged

			// stack that the old tokens had at the same point
			let stack2 = stack
			const addToken = (t, style) => {
				const lines = t.split('\n'), n = newToken(lines[0], style)
				n.l = t.length; n.stack = stack; n.tokenStyle = style; el.l += n.l
				el.insertBefore(n, tok)
				for(let q = 1; q < lines.length; q++){
					const n = newToken(lines[q], style)
					let el2
					if(excess.length > used){
						el2 = excess[used++]
						el2.firstChild.replaceWith(n)
						tok = n.nextSibling
					}else{
						el2 = addLine(el.nextSibling)
						el2.append(n)
						for(let t = tok; t;){ const n = t.nextSibling; el2.append(t); el2.l += t.l; el.l -= t.l; t = n }
					}
					el2.stack = stack
					el = el2
				}
			}
			// Lines whose start was removed, they get reused by addToken
			let excess = [], used = 0
			const remTokens = () => { while(l > 0){
				let x = null
				if(tok) el.l -= tok.l
				else if(excess.length > used){
					x = excess[excess.length-1]
					tok = x.firstChild.nextSibling
					if(!tok) break
					x.l -= tok.l
				}else break
				l -= tok.l; stack2 = tok.stack
				const next = tok.nextSibling
				tok.remove()
				if(!next){
					// The token continues on the next line
					let el2 = x ?? el
					while(el2 = el2.nextSibling?.nextSibling){
						excess.push(el2)
						if(el2.firstChild != el2.lastChild) break
					}
				}
				tok = x ? null : next
			} }
			// Remove the excess lines and move their tokens to the current one
			const joinLines = () => {
				if(excess.length == used) return
				for(let t = excess[excess.length-1].firstChild.nextSibling; t;){
					const n = t.nextSibling
					el.insertBefore(t, null); el.l += t.l
					tok ??= t; t = n
				}
				for(; used < excess.length; used++) excess[used].previousSibling.remove(), excess[used].remove()
				excess = []; used = 0
			}
			// If the old token at this position is the same except for its style, updates it and moves past it
			const reuseToken = (len, style) => {
				joinLines()
				if(!tok || tok.l != len) return false
				const old = tok.tokenStyle, same = old === style
				if(!same && (!old || !style)) return false // text nodes can't be styled
				stack2 = tok.stack
				tok.stack = stack
				if(!same) tok.className = style.description, tok.tokenStyle = style
				for(let n = v.indexOf('\n', i); n >= 0 && n < i+len; n = v.indexOf('\n', n+1)){
					el = el.nextSibling.nextSibling
					el.stack = stack
					tok = el.firstChild
					if(!same) tok.className = style.description
				}
				tok = tok.nextSibling
				return true
			}
			remTokens()
			l -= e; let inv = 0, zw = 0
			t: while(i < v.length){
				if(!stack.rules) console.error(`code-area language: unknown state '${stack.frame}'`), stack.rules = new Rules([])
				for(const rule of stack.rules.at(v.charCodeAt(i))){
					const {input} = rule
					input.lastIndex = i
					if(!input.test(v)) continue
					const len = input.lastIndex-i
					if(!len && zw >= MAX_ZERO_WIDTH) continue
					const edge = rule.apply(stack, v, i, i+len)
					if(!edge) continue
					if(inv){
						remTokens()
						addToken(v.slice(i-inv, i), null), inv = 0
					}
					stack = edge.stack
					if(!len){ zw++; continue t }
					zw = 0
					if(l || !reuseToken(len, edge.style)){
						l += len
						remTokens()
						addToken(v.slice(i, i+len), edge.style)
					}
					i += len
					if(!l && stack === stack2) break t
					continue t
				}
				inv++; i++; l++; zw = 0
			}
			if(inv){
				remTokens()
				addToken(v.slice(i-inv), null)
			}
			joinLines()
			const w = Math.floor(Math.log10(Math.max(-this.#firstLine, main.childElementCount*.5+this.#firstLine-1)))+1.5
			main.style.setProperty('--g', this.#textarea.style.paddingLeft = `max(var(--min-gutter) * 1ch,${w}ch)`)
		}
		insert(t, s = this.#textarea.selectionStart, e = this.#textarea.selectionEnd, seek = undefined){
			this.#textarea.setRangeText(t, s, e, typeof seek == 'boolean' ? seek ? 'end' : 'start' : 'preserve')
			this.#redraw(s,e,s+t.length)
		}
		select(a, b = a){
			const m = Math.min(a,b)
			this.#textarea.setSelectionRange(this.#os = m,this.#oe = a+b-m,m==a?'forward':'backward')
		}
		static TAB_OVERRIDE = (s, e, v, c, ev) => {
			if(s === e) c.insert('\t', s, e, true)
			else c.insert(ev.shiftKey ? v.replace(/\n\t/g,'\n') : v.replace(/\n/g,'\n\t'))
		}
		keyOverrides = new Map().set('Tab', CodeAreaElement.TAB_OVERRIDE)
		constructor(){
			super()
			this.#sh.adoptedStyleSheets.push(sheet)
			this.#sh.appendChild(this.#el)
			this.#sh.append(this.#textarea)
			this.#textarea.spellcheck = false
			this.#textarea.onchange = this.submitChangeEvent
			this.#textarea.onkeydown = ev => {
				if(ev.keyCode === 13 && ev.shiftKey){ if(!this.#codeScheduled) this.submitChangeEvent(); return false }
				const s = this.#textarea.selectionStart, e = this.#textarea.selectionEnd, v = this.#textarea.value.slice(s, e)
				let k = ev.key
				if(k.length == 1) k = k.toUpperCase()
				const k0 = k
				if(ev.shiftKey&&k0!='Shift') k = 'Shift+'+k
				if(ev.altKey&&k0!='Alt') k = 'Alt+'+k
				if((ev.ctrlKey||ev.metaKey)&&k0!='Control'&&k0!='Meta') k = 'Ctrl+'+k
				const o = this.keyOverrides.get(k) ?? this.keyOverrides.get(k0)
				if(o) o(s, e, v, this, ev) || ev.preventDefault()
			}
			this.#textarea.oninput = ev => {
				const t = this.#textarea, e = t.selectionStart
				if(ev.inputType == 'insertCompositionText'){
					const d = ev.data, e2 = e-d.length
					if(t.value.slice(e2,e) == d && this.#os>e2) this.#os = e2
				}
				this.#redraw(Math.min(this.#os, this.#os = t.selectionStart), this.#oe, this.#oe = e)
				if(SAFARI) // force deterministic text wrapping, truly a safari moment of all time
					t.style.display = 'none', t.offsetWidth, t.style.display = ''
			}
			this.#el.onclick = ev => {
				const target = ev.composedPath()[0]
				if(!(target instanceof HTMLLabelElement)) return
				this.onlineclick?.(Array.prototype.indexOf.call(this.#el.children, target)*.5+this.#firstLine, this)
				return false
			}
		}
		attributeChangedCallback(n, _, v){
			if(n == 'disabled') this.disabled = v != null
			else if(n == 'value') this.value = v
		}
		rehighlight(){
			if(this.#rhScheduled) return
			this.#rhScheduled = requestAnimationFrame(() => {
				this.#rhScheduled = 0
				this.#redraw(0, this.#ol, this.#textarea.value.length)
			})
		}
	})}