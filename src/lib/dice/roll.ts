export type DiceTerm = {
	sign: 1 | -1;
	count: number;
	sides: number;
	values: number[];
};

export type ConstTerm = {
	sign: 1 | -1;
	value: number;
};

export type Term = ({ kind: 'dice' } & DiceTerm) | ({ kind: 'const' } & ConstTerm);

export type RollResult = {
	expression: string;
	terms: Term[];
	total: number;
	breakdown: string;
};

// Matches a dice term (e.g. "d6", "2d20") or a plain integer, with optional leading sign.
const TOKEN_RE = /([+-])?\s*(\d*)d(\d+)|([+-])?\s*(\d+)/gi;

export function rollExpression(input: string): RollResult {
	const expression = input.trim();
	if (!expression) throw new Error('Пустое выражение');

	const terms: Term[] = [];
	let total = 0;
	let consumed = 0;
	let firstTermHadSign = false;

	TOKEN_RE.lastIndex = 0;
	let match: RegExpExecArray | null;
	while ((match = TOKEN_RE.exec(expression)) !== null) {
		// Ensure matches are contiguous (no garbage between them, ignoring whitespace).
		const between = expression.slice(consumed, match.index).trim();
		if (between.length > 0) {
			throw new Error(`Не удалось разобрать: "${between}"`);
		}
		consumed = match.index + match[0].length;

		const signRaw = match[1] ?? match[4];
		if (terms.length === 0 && signRaw) firstTermHadSign = true;
		const sign: 1 | -1 = signRaw === '-' ? -1 : 1;

		if (match[3] !== undefined) {
			const count = match[2] === '' ? 1 : parseInt(match[2], 10);
			const sides = parseInt(match[3], 10);
			if (!Number.isFinite(count) || count < 1 || count > 100) {
				throw new Error(`Недопустимое количество кубиков: ${count}`);
			}
			if (!Number.isFinite(sides) || sides < 2 || sides > 1000) {
				throw new Error(`Недопустимое число граней: ${sides}`);
			}
			const values: number[] = [];
			let sum = 0;
			for (let i = 0; i < count; i++) {
				const v = 1 + Math.floor(Math.random() * sides);
				values.push(v);
				sum += v;
			}
			terms.push({ kind: 'dice', sign, count, sides, values });
			total += sign * sum;
		} else {
			const value = parseInt(match[5], 10);
			terms.push({ kind: 'const', sign, value });
			total += sign * value;
		}
	}

	if (consumed < expression.length) {
		const tail = expression.slice(consumed).trim();
		if (tail.length > 0) throw new Error(`Не удалось разобрать: "${tail}"`);
	}

	if (terms.length === 0) throw new Error('Нет кубиков или чисел');

	const breakdown = formatBreakdown(terms, firstTermHadSign);
	return { expression, terms, total, breakdown };
}

function formatBreakdown(terms: Term[], firstHadSign: boolean): string {
	const parts: string[] = [];
	for (let i = 0; i < terms.length; i++) {
		const t = terms[i];
		const isFirst = i === 0;
		const signStr = t.sign === -1 ? '−' : '+';
		if (isFirst) {
			if (firstHadSign) parts.push(signStr);
		} else {
			parts.push(signStr);
		}
		if (t.kind === 'dice') {
			if (t.count === 1) parts.push(String(t.values[0]));
			else parts.push(`[${t.values.join('+')}]`);
		} else {
			parts.push(String(t.value));
		}
	}
	return parts.join(' ');
}
