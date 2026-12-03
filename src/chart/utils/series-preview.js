/**
 * Draw renamed series in the editor with the styles they will get on Apply.
 *
 * Nothing here is saved: the chart renders from the block attributes plus
 * the remap the author is about to make, so a renamed header keeps its look
 * while it is typed and while the remap banner is open.
 */
import {
	followSeriesRenames,
	remapSeries,
	resolvePendingSeries,
} from './series-remap';
import { getSeriesRemapTargets } from './series-value-keys';

/**
 * New series that can take a dropped series' styles, one row per name.
 *
 * A pending series saved before `added` was recorded offers every current
 * series of its kind.
 *
 * @param {Object} attributes Chart block attributes.
 * @param {Object} pending    Pending series by old name.
 * @return {Array<{key: string, name: string, source: ?string}>} Rows, in data order.
 */
export function newSeriesRows(attributes, pending) {
	const sources = [
		...new Set(Object.values(pending).map((slot) => slot?.source ?? null)),
	];
	return sources.flatMap((source) => {
		const slots = Object.values(pending).filter(
			(slot) => (slot?.source ?? null) === source
		);
		const current = getSeriesRemapTargets(attributes, source);
		const added = slots.every((slot) => Array.isArray(slot?.added))
			? new Set(slots.flatMap((slot) => slot.added))
			: new Set(current);
		return current
			.filter((name) => added.has(name))
			.map((name) => ({ key: `${source ?? ''}:${name}`, name, source }));
	});
}

/**
 * The existing series each banner row will take: the author's pick, or the
 * series whose column the new name took when the author has not picked.
 *
 * @param {Object}                 attributes Chart block attributes.
 * @param {Object<string, string>} [choices]  Row key to the picked old name. `''` means none.
 * @return {{rows: Array<Object>, selected: Object<string, string>}} Banner rows and the old name per row key.
 */
export function remapSelections(attributes, choices = {}) {
	const pending = attributes.pendingSeriesRemap ?? {};
	const rows = newSeriesRows(attributes, pending);
	const picked = new Set(Object.values(choices).filter(Boolean));
	const selected = {};
	rows.forEach((row) => {
		if (
			row.key in choices &&
			(choices[row.key] === '' || pending[choices[row.key]])
		) {
			selected[row.key] = choices[row.key];
			return;
		}
		const guessed = Object.keys(pending).find(
			(name) =>
				(pending[name]?.source ?? null) === row.source &&
				pending[name]?.guess === row.name
		);
		if (guessed && !picked.has(guessed)) {
			selected[row.key] = guessed;
		}
	});
	return { rows, selected };
}

/**
 * Attribute changes that Apply makes for the banner's current choices.
 *
 * @param {Object} attributes Chart block attributes.
 * @param {Object} [choices]  Banner choices by row key.
 * @return {Object} Attributes to pass to setAttributes.
 */
export function resolveRemapChoices(attributes, choices) {
	const pending = attributes.pendingSeriesRemap ?? {};
	const { rows, selected } = remapSelections(attributes, choices ?? {});
	const resolved = Object.fromEntries(
		Object.keys(pending).map((name) => [
			name,
			rows.find((row) => selected[row.key] === name)?.name ?? null,
		])
	);
	const kept = rows
		.filter((row) => !selected[row.key])
		.map((row) => row.name);
	return resolvePendingSeries(attributes, resolved, kept);
}

/**
 * Attributes to draw the chart with while series are being renamed: the
 * result of Apply for the banner's choices, plus header renames not
 * committed yet.
 *
 * @param {Object} attributes        Chart block attributes.
 * @param {Object} preview
 * @param {Object} [preview.typing]  `{ mapping, slots }` for a header rename not committed yet.
 * @param {Object} [preview.choices] Banner choices by row key.
 * @return {Object} Attributes for the chart config. The block attributes when nothing is pending.
 */
export function previewSeriesAttributes(attributes, { typing, choices } = {}) {
	let next = attributes;
	if (Object.keys(attributes.pendingSeriesRemap ?? {}).length > 0) {
		// A new series typed again keeps the pending entry that lists it.
		const pending = followSeriesRenames(
			attributes.pendingSeriesRemap,
			typing?.mapping
		);
		const current =
			pending === attributes.pendingSeriesRemap
				? attributes
				: { ...attributes, pendingSeriesRemap: pending };
		next = { ...next, ...resolveRemapChoices(current, choices) };
	}
	if (typing && Object.keys(typing.mapping ?? {}).length > 0) {
		next = { ...next, ...remapSeries(next, typing.mapping, typing.slots) };
	}
	return next;
}
