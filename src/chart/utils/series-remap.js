/**
 * Move per-series settings when a data change renames or drops a series.
 *
 * Settings are keyed by the series header text, so a rename leaves them
 * on a name the chart no longer draws.
 */

const VIEWPORTS = ['mobile', 'tablet'];

/**
 * Render settings by the kind of name they hold: column headers, cell values
 * (row labels, group values), or either.
 */
const DATA_RENDER_FIELDS = {
	header: {
		values: ['groupBreaksCategory', 'sortKey'],
		nested: { rowFilter: { values: ['column'] } },
	},
	value: {
		lists: ['groupBreaksCategoryValues'],
		nested: { rowFilter: { lists: ['exclude'] } },
	},
	either: { lists: ['highlightedCategories'] },
};

/**
 * Attribute groups that name columns, beyond styles, labels, the legend, and
 * the render settings.
 */
const NAMED_FIELDS = {
	diffColumn: { values: ['category'] },
	divergingBar: {
		lists: ['positiveCategories', 'negativeCategories'],
		values: ['netPositiveCategory', 'netNegativeCategory'],
		nested: {
			neutralBar: { values: ['category'] },
			secondary: {
				lists: ['positiveCategories', 'negativeCategories'],
				rows: ['categoryStyles'],
			},
		},
	},
	errorBars: { rows: ['categories'] },
	netValues: {
		nested: {
			positive: { values: ['category'] },
			negative: { values: ['category'] },
		},
	},
	nodes: { values: ['sizeCategory'] },
	sankey: { values: ['sourceKey', 'targetKey', 'valueKey'] },
};

/**
 * Whether a series carries settings an author would lose.
 *
 * @param {Object}  attributes Chart block attributes.
 * @param {string}  name       Series name.
 * @param {?string} [family]   `'header'` or `'value'` to check only that kind of name's settings.
 * @return {boolean} True when the series has per-series settings.
 */
function hasSeriesSettings(attributes, name, family) {
	const checkHeader = family !== 'value';
	const checkValue = family !== 'header';
	const layers = [
		attributes,
		...VIEWPORTS.map((viewport) => attributes[viewport] ?? {}),
	];
	const inLayer = (layer) =>
		Boolean(layer.seriesStyles?.[name]) ||
		Boolean(layer.customLegendLabels?.[name]) ||
		Boolean(layer.customPanelTitles?.[name]) ||
		Boolean(layer.legend?.categories?.includes(name)) ||
		Boolean(layer.dataRender?.categories?.includes(name)) ||
		fieldsName(layer.dataRender, name, DATA_RENDER_FIELDS.either) ||
		(checkHeader &&
			(fieldsName(
				withoutInactiveGroupBreaks(layer.dataRender),
				name,
				DATA_RENDER_FIELDS.header
			) ||
				Object.entries(NAMED_FIELDS).some(([group, fields]) =>
					fieldsName(layer[group], name, fields)
				))) ||
		(checkValue &&
			fieldsName(layer.dataRender, name, DATA_RENDER_FIELDS.value));
	const panelStyles = attributes.smallMultiples?.panelStyles ?? {};

	return (
		layers.some(inLayer) ||
		Boolean(panelStyles[name]) ||
		Object.values(panelStyles).some((rows) => Boolean(rows?.[name]))
	);
}

/**
 * Render settings without the group break column when group breaks are off.
 * New charts get a default column, so it is not an author's setting.
 *
 * @param {Object|undefined} dataRender Render settings.
 * @return {Object|undefined} Render settings to check for series names.
 */
function withoutInactiveGroupBreaks(dataRender) {
	if (!dataRender || dataRender.groupBreaksActive) {
		return dataRender;
	}
	const { groupBreaksCategory, ...rest } = dataRender;
	return rest;
}

/**
 * Whether an attribute group names a series in any of the given fields.
 *
 * @param {Object|undefined} source Attribute group.
 * @param {string}           name   Series name.
 * @param {Object}           fields Field description, as for `renameFields`.
 * @return {boolean} True when a field holds the name.
 */
function fieldsName(source, name, fields) {
	const { lists = [], values = [], rows = [], nested = {} } = fields;
	if (!source || typeof source !== 'object') {
		return false;
	}
	return (
		lists.some((field) => source[field]?.includes?.(name)) ||
		values.some((field) => source[field] === name) ||
		rows.some((field) => Boolean(source[field]?.[name])) ||
		Object.entries(nested).some(([field, childFields]) =>
			fieldsName(source[field], name, childFields)
		)
	);
}

/**
 * Series the baseline had that the current data does not, and that carry
 * settings.
 *
 * @param {string[]} baselineKeys Series names at the last commit.
 * @param {string[]} currentKeys  Series names now.
 * @param {Object}   attributes   Chart block attributes.
 * @param {?string}  [family]     `'header'` or `'value'`: the kind of name the keys are.
 * @return {string[]} Dropped series names, in baseline order.
 */
export function findDroppedSeries(
	baselineKeys,
	currentKeys,
	attributes,
	family
) {
	const current = new Set(currentKeys);
	return baselineKeys.filter(
		(name) =>
			!current.has(name) && hasSeriesSettings(attributes, name, family)
	);
}

/**
 * Legend and selection slots of each series, read before the data changed.
 *
 * @param {Object}   attributes Chart block attributes at the last commit.
 * @param {string[]} names      Series names to record.
 * @return {Object<string, {legendIndex: number, selectedIndex: number}>} Slots by name.
 */
export function recordSeriesSlots(attributes, names) {
	const legend = attributes.legend?.categories ?? [];
	const selected = attributes.dataRender?.categories ?? [];
	return Object.fromEntries(
		names.map((name) => [
			name,
			{
				legendIndex: legend.indexOf(name),
				selectedIndex: selected.indexOf(name),
			},
		])
	);
}

/**
 * Point pending entries at the names their new series have now. A new series
 * can be renamed again while the banner is open; its name is then in the
 * entry's `added` list and may be its `guess`.
 *
 * @param {Object<string, Object>} pending  Pending series by old name.
 * @param {Object<string, string>} renames  Name before to name after.
 * @param {?string}                [source] `'value'` for cell-value series, else null.
 * @return {Object<string, Object>} Pending series. The same object when no entry follows a rename.
 */
export function followSeriesRenames(pending = {}, renames = {}, source = null) {
	if (Object.keys(renames).length === 0) {
		return pending;
	}
	const follow = (name) => renames[name] ?? name;
	let changed = false;
	const next = Object.fromEntries(
		Object.entries(pending).map(([name, slot]) => {
			if ((slot?.source ?? null) !== (source ?? null)) {
				return [name, slot];
			}
			const added = Array.isArray(slot.added)
				? [...new Set(slot.added.map(follow))]
				: slot.added;
			const guess =
				slot.guess === undefined ? undefined : follow(slot.guess);
			const moved =
				guess !== slot.guess ||
				(Array.isArray(added) &&
					added.some((entry, i) => entry !== slot.added[i]));
			if (!moved) {
				return [name, slot];
			}
			changed = true;
			return [
				name,
				{
					...slot,
					...(added !== undefined && { added }),
					...(guess !== undefined && { guess }),
				},
			];
		})
	);
	return changed ? next : pending;
}

/**
 * Next `pendingSeriesRemap` after a commit.
 *
 * Header and value trackers each pass only their own live names as `keys`.
 * Clear a pending entry only when that name is live again in the same
 * tracker family, so one commit cannot drop the other's pending rows.
 *
 * @param {Object<string, Object>} pending          Current pending series.
 * @param {Object}                 commit           Commit from the series tracker.
 * @param {Object<string, Object>} commit.slots     Newly dropped series and their slots.
 * @param {string[]}               commit.keys      Series names now for this tracker.
 * @param {Object<string, string>} [commit.renames] Series renamed in place by this commit.
 * @param {?string}                [source]         `'value'` for cell-value series, else null.
 * @return {Object<string, Object>} Next pending series.
 */
export function mergePendingSeries(
	pending = {},
	{ slots, keys, renames },
	source = null
) {
	const current = new Set(keys);
	const commitSource = source ?? null;
	return Object.fromEntries(
		Object.entries({
			...followSeriesRenames(pending, renames, commitSource),
			...slots,
		}).filter(([name, slot]) => {
			if (!current.has(name)) {
				return true;
			}
			return (slot?.source ?? null) !== commitSource;
		})
	);
}

/**
 * Move keyed rows from old names to new names.
 *
 * @param {Object|undefined}       rows    Rows keyed by series name.
 * @param {Object<string, string>} mapping Old name to new name.
 * @return {Object|undefined} Rows under the new names.
 */
function moveRows(rows, mapping) {
	if (!rows) {
		return rows;
	}
	const next = { ...rows };
	Object.entries(mapping).forEach(([from, to]) => {
		if (!(from in next)) {
			return;
		}
		next[to] = { ...next[to], ...next[from] };
		delete next[from];
	});
	return next;
}

/**
 * Attribute changes that move each old series' settings to its new name.
 *
 * @param {Object}                 attributes  Chart block attributes.
 * @param {Object<string, string>} requested   Old name to new name. A name mapped to itself is left alone.
 * @param {Object<string, Object>} [snapshots] Old name to `{ legendIndex, selectedIndex }` recorded when it dropped.
 * @return {Object} Attributes to pass to setAttributes.
 */
export function remapSeries(attributes, requested, snapshots = {}) {
	const mapping = Object.fromEntries(
		Object.entries(requested).filter(([from, to]) => from !== to)
	);
	if (Object.keys(mapping).length === 0) {
		return {};
	}
	const families = {
		all: mapping,
		header: mappingForFamily(mapping, snapshots, 'header'),
		value: mappingForFamily(mapping, snapshots, 'value'),
	};
	const patch = remapLayer(attributes, families, snapshots);

	VIEWPORTS.forEach((viewport) => {
		const layer = attributes[viewport];
		if (!layer) {
			return;
		}
		const changes = remapLayer(layer, families);
		if (Object.keys(changes).length > 0) {
			patch[viewport] = { ...layer, ...changes };
		}
	});

	const smallMultiples = attributes.smallMultiples;
	if (smallMultiples?.panelStyles) {
		const rowsMoved = Object.fromEntries(
			Object.entries(smallMultiples.panelStyles).map(
				([panelKey, rows]) => [panelKey, moveRows(rows, mapping)]
			)
		);
		patch.smallMultiples = {
			...smallMultiples,
			// Grouped panels are named by cell values, which can be renamed too.
			panelStyles: moveRows(rowsMoved, mapping),
		};
	}

	return patch;
}

/**
 * The part of a mapping whose old names are of one kind. A name with no
 * recorded slot could be either, so it is in both.
 *
 * @param {Object<string, string>} mapping   Old name to new name.
 * @param {Object<string, Object>} snapshots Old name to recorded slots, with `source: 'value'` for cell values.
 * @param {string}                 family    `'header'` or `'value'`.
 * @return {Object<string, string>} Old name to new name.
 */
function mappingForFamily(mapping, snapshots, family) {
	return Object.fromEntries(
		Object.entries(mapping).filter(
			([from]) =>
				!(from in snapshots) ||
				(snapshots[from]?.source === 'value') === (family === 'value')
		)
	);
}

/**
 * Changes for one attribute layer: the block itself or a viewport override.
 *
 * @param {Object}                 layer           Attributes or a viewport override.
 * @param {Object}                 families
 * @param {Object<string, string>} families.all    Old name to new name.
 * @param {Object<string, string>} families.header The part for column headers.
 * @param {Object<string, string>} families.value  The part for cell values.
 * @param {Object<string, Object>} [snapshots]     Old name to recorded slots.
 * @return {Object} Changed attribute groups only.
 */
function remapLayer(layer, { all: mapping, header, value }, snapshots = {}) {
	const changes = {};
	['seriesStyles', 'customLegendLabels', 'customPanelTitles'].forEach(
		(group) => {
			if (layer[group]) {
				changes[group] = moveRows(layer[group], mapping);
			}
		}
	);

	if (Array.isArray(layer.legend?.categories)) {
		changes.legend = {
			...layer.legend,
			categories: moveListEntries(
				layer.legend.categories,
				mapping,
				snapshots,
				'legendIndex'
			),
		};
	}

	if (layer.dataRender) {
		const dataRender = { ...layer.dataRender };
		if (Array.isArray(dataRender.categories)) {
			dataRender.categories = moveListEntries(
				dataRender.categories,
				mapping,
				snapshots,
				'selectedIndex'
			);
		}
		let renamed = renameFields(
			dataRender,
			mapping,
			DATA_RENDER_FIELDS.either
		);
		renamed = renameFields(renamed, header, DATA_RENDER_FIELDS.header);
		renamed = renameFields(renamed, value, DATA_RENDER_FIELDS.value);
		// Threshold and linear domains hold bin edges, not names.
		if (
			renamed.mapScale === 'ordinal' &&
			Array.isArray(renamed.mapScaleDomain)
		) {
			renamed.mapScaleDomain = renameEntries(
				renamed.mapScaleDomain,
				value
			);
		}
		changes.dataRender = renamed;
	}

	Object.entries(NAMED_FIELDS).forEach(([group, fields]) => {
		if (layer[group] && typeof layer[group] === 'object') {
			changes[group] = renameFields(layer[group], header, fields);
		}
	});

	return changes;
}

/**
 * Rename series names held in an object's fields.
 *
 * @param {Object}                 source          Attribute group.
 * @param {Object<string, string>} mapping         Old name to new name.
 * @param {Object}                 fields
 * @param {string[]}               [fields.lists]  Fields that hold arrays of names. Each name is renamed in place.
 * @param {string[]}               [fields.values] Fields that hold one name.
 * @param {string[]}               [fields.rows]   Fields that hold rows keyed by name.
 * @param {Object<string, Object>} [fields.nested] Child objects, each described the same way.
 * @return {Object} Next attribute group.
 */
function renameFields(
	source,
	mapping,
	{ lists = [], values = [], rows = [], nested = {} }
) {
	const next = { ...source };
	lists.forEach((field) => {
		if (Array.isArray(next[field])) {
			next[field] = renameEntries(next[field], mapping);
		}
	});
	values.forEach((field) => {
		if (typeof next[field] === 'string' && next[field] in mapping) {
			next[field] = mapping[next[field]];
		}
	});
	rows.forEach((field) => {
		if (next[field]) {
			next[field] = moveRows(next[field], mapping);
		}
	});
	Object.entries(nested).forEach(([field, childFields]) => {
		if (next[field] && typeof next[field] === 'object') {
			next[field] = renameFields(next[field], mapping, childFields);
		}
	});
	return next;
}

/**
 * Rename names in a list without moving them. A name the list already has
 * is not added twice.
 *
 * @param {string[]}               list    Series names.
 * @param {Object<string, string>} mapping Old name to new name.
 * @return {string[]} Next list.
 */
function renameEntries(list, mapping) {
	return [...new Set(list.map((name) => mapping[name] ?? name))];
}

/**
 * Put each new name in the slot its old name held.
 *
 * The old name may already be gone from the list (the legend order effect
 * prunes names the data no longer has), so fall back to the slot recorded
 * when the series was dropped.
 *
 * @param {string[]}               list      Ordered series names.
 * @param {Object<string, string>} mapping   Old name to new name.
 * @param {Object<string, Object>} snapshots Old name to recorded slots.
 * @param {string}                 slotField `legendIndex` or `selectedIndex`.
 * @return {string[]} Next list.
 */
function moveListEntries(list, mapping, snapshots, slotField) {
	let next = [...list];
	Object.entries(mapping).forEach(([from, to]) => {
		const liveIndex = next.indexOf(from);
		const recordedIndex = snapshots[from]?.[slotField] ?? -1;
		if (liveIndex < 0 && recordedIndex < 0) {
			return;
		}
		next = next.filter((name) => name !== to);
		if (liveIndex >= 0) {
			const index = next.indexOf(from);
			next.splice(index, 1, to);
			return;
		}
		next.splice(Math.min(recordedIndex, next.length), 0, to);
	});
	return next;
}

const SERIES_ROW_GROUPS = [
	'seriesStyles',
	'customLegendLabels',
	'customPanelTitles',
];

/**
 * A layer without one series' rows.
 *
 * @param {Object} layer Attributes or a viewport override.
 * @param {string} name  Series name.
 * @return {Object} Layer changes. Empty when the layer has no rows for the name.
 */
function withoutLayerRows(layer, name) {
	const changes = {};
	SERIES_ROW_GROUPS.forEach((group) => {
		if (layer[group] && name in layer[group]) {
			const { [name]: _dropped, ...rest } = layer[group];
			changes[group] = rest;
		}
	});
	return changes;
}

/**
 * Attribute changes that delete series rows the author chose not to keep.
 *
 * @param {Object}   attributes Chart block attributes.
 * @param {string[]} names      Series names to drop.
 * @return {Object} Attributes to pass to setAttributes.
 */
function dropSeries(attributes, names) {
	let next = { ...attributes };
	names.forEach((name) => {
		next = { ...next, ...withoutLayerRows(next, name) };
		VIEWPORTS.forEach((viewport) => {
			if (next[viewport]) {
				next[viewport] = {
					...next[viewport],
					...withoutLayerRows(next[viewport], name),
				};
			}
		});
		const panelStyles = next.smallMultiples?.panelStyles;
		if (panelStyles) {
			const { [name]: _ownPanel, ...otherPanels } = panelStyles;
			next.smallMultiples = {
				...next.smallMultiples,
				panelStyles: Object.fromEntries(
					Object.entries(otherPanels).map(([panelKey, rows]) => {
						if (!rows || !(name in rows)) {
							return [panelKey, rows];
						}
						const { [name]: _row, ...rest } = rows;
						return [panelKey, rest];
					})
				),
			};
		}
	});
	return next;
}

/**
 * A series list with dropped names replaced, in order, by new series kept
 * unmapped, so those series keep the dropped series' place and visibility.
 * Dropped names with no replacement leave the list.
 *
 * @param {string[]|undefined}     list      Legend or rendered series names.
 * @param {Set<string>}            dropped   Dropped series names.
 * @param {string[]}               kept      New series kept unmapped.
 * @param {Object<string, Object>} snapshots Old name to recorded slots.
 * @param {string}                 slotField `legendIndex` or `selectedIndex`.
 * @return {string[]|undefined} New list, or the same list when nothing changed.
 */
function fillDroppedSlots(list, dropped, kept, snapshots, slotField) {
	if (!Array.isArray(list)) {
		return list;
	}
	const slotOf = (name) => {
		const liveIndex = list.indexOf(name);
		return liveIndex >= 0
			? liveIndex
			: (snapshots[name]?.[slotField] ?? -1);
	};
	const slotted = [...dropped]
		.filter((name) => slotOf(name) >= 0)
		.sort((a, b) => slotOf(a) - slotOf(b));
	if (slotted.length === 0) {
		return list;
	}
	const mapping = Object.fromEntries(
		slotted.slice(0, kept.length).map((name, index) => [name, kept[index]])
	);
	const next = moveListEntries(list, mapping, snapshots, slotField).filter(
		(name) => !dropped.has(name)
	);
	const unchanged =
		next.length === list.length &&
		next.every((name, index) => name === list[index]);
	return unchanged ? list : next;
}

/**
 * Apply the author's choice for each pending series in one change, so one
 * undo reverts it.
 *
 * @param {Object}                      attributes Chart block attributes.
 * @param {Object<string, string|null>} choices    Old name to a current series, or null to drop its settings. Names left out stay pending.
 * @param {string[]}                    [kept]     New series kept unmapped. They take the dropped series' slots.
 * @return {Object} Attributes to pass to setAttributes.
 */
export function resolvePendingSeries(attributes, choices, kept = []) {
	const pending = attributes.pendingSeriesRemap ?? {};
	const mapping = {};
	const dropped = [];

	Object.entries(choices).forEach(([name, choice]) => {
		if (!(name in pending)) {
			return;
		}
		if (choice === null) {
			dropped.push(name);
		} else if (typeof choice === 'string' && choice !== '') {
			mapping[name] = choice;
		}
	});

	// A header kept unmapped at the dropped header's column still takes its
	// chart settings (sort key, diverging sides, and the like), just not its styles.
	const keptSet = new Set(kept);
	const unstyled = Object.fromEntries(
		dropped
			.filter((name) => keptSet.has(pending[name]?.guess))
			.map((name) => [name, pending[name].guess])
	);
	const unpaired = dropped.filter((name) => !(name in unstyled));
	const unstyledTargets = Object.values(unstyled);

	const next = dropSeries(
		{
			...attributes,
			...remapSeries(attributes, { ...mapping, ...unstyled }, pending),
		},
		[...unpaired, ...unstyledTargets]
	);
	const unpairedSet = new Set(unpaired);
	const unpairedKept = kept.filter((name) => !unstyledTargets.includes(name));
	[
		['legend', 'legendIndex'],
		['dataRender', 'selectedIndex'],
	].forEach(([key, slotField]) => {
		const categories = fillDroppedSlots(
			next[key]?.categories,
			unpairedSet,
			unpairedKept,
			pending,
			slotField
		);
		if (categories !== next[key]?.categories) {
			next[key] = { ...next[key], categories };
		}
	});

	const resolved = new Set([...Object.keys(mapping), ...dropped]);
	next.pendingSeriesRemap = Object.fromEntries(
		Object.entries(pending).filter(([name]) => !resolved.has(name))
	);

	return pickChanged(attributes, next);
}

/**
 * Top-level attributes whose value changed.
 *
 * @param {Object} before Attributes before.
 * @param {Object} after  Attributes after.
 * @return {Object} Changed attributes only.
 */
function pickChanged(before, after) {
	return Object.fromEntries(
		Object.entries(after).filter(([key, value]) => before[key] !== value)
	);
}
