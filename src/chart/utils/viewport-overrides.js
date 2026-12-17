/**
 * Pure utilities for reading, deep-merging, pruning, counting, and clearing
 * viewport-specific chart attribute overrides (`tablet` and `mobile`).
 *
 * Desktop is the base attribute set and has no override bucket.
 */
import { migrateLegacyMobileAttributes } from './migrate-legacy-mobile-attributes';

export const OVERRIDE_VIEWPORTS = ['tablet', 'mobile'];

/**
 * Viewports whose overrides a wizard edit scope should summarize. Desktop has
 * no override bucket of its own, so it covers every override viewport.
 *
 * @param {string} deviceType `'desktop'` | `'tablet'` | `'mobile'`.
 * @return {string[]} Override viewports in scope.
 */
export function getOverrideScope(deviceType) {
	return OVERRIDE_VIEWPORTS.includes(deviceType)
		? [deviceType]
		: [...OVERRIDE_VIEWPORTS];
}

/**
 * Top-level attribute groups that store keyed maps where replacing the map
 * (including setting `{}`) must be treated as an atomic value rather than
 * recursively merged with previous keys.
 */
const ATOMIC_GROUPS = new Set([
	'customLegendLabels',
	'customTickLabels',
	'customPanelTitles',
]);

/**
 * Nested `group.path` keys that store keyed maps or compound objects where
 * updates replace the map wholesale.
 */
const ATOMIC_PATHS = new Set([
	'labels.customPositions',
	'diffColumn.customLabels',
	'shapes.customStyles',
	'shapes.segmentStyles',
	'smallMultiples.panelStyles',
]);

/**
 * Nested `group.path` keys that deep-merge on write/render so untouched
 * sibling keys still inherit from Desktop, but display and clear as one
 * logical control in the wizard UI (e.g. BoxControl for Padding).
 */
const DISPLAY_ATOMIC_PATHS = new Set(['layout.padding']);

/**
 * Whether `value` is a plain key-value record (not null, array, or primitive).
 *
 * @param {*} value
 * @return {boolean} True when `value` is a plain object.
 */
export function isPlainObject(value) {
	if (value === null || typeof value !== 'object' || Array.isArray(value)) {
		return false;
	}
	const proto = Object.getPrototypeOf(value);
	return (
		proto === null ||
		proto === Object.prototype ||
		Object.getPrototypeOf(proto) === null
	);
}

/**
 * Structural deep equality for JSON-serializable attribute values.
 *
 * @param {*} a
 * @param {*} b
 * @return {boolean} True when `a` and `b` are structurally equal.
 */
export function valuesEqual(a, b) {
	if (Object.is(a, b)) {
		return true;
	}
	if (Array.isArray(a) && Array.isArray(b)) {
		if (a.length !== b.length) {
			return false;
		}
		return a.every((item, index) => valuesEqual(item, b[index]));
	}
	if (isPlainObject(a) && isPlainObject(b)) {
		const keysA = Object.keys(a).filter((key) => a[key] !== undefined);
		const keysB = Object.keys(b).filter((key) => b[key] !== undefined);
		if (keysA.length !== keysB.length) {
			return false;
		}
		return keysA.every(
			(key) =>
				Object.prototype.hasOwnProperty.call(b, key) &&
				valuesEqual(a[key], b[key])
		);
	}
	return false;
}

/**
 * Read a nested value by dot path (`'tickLabels.dx'`) or return `obj` when
 * `path` is empty.
 *
 * @param {Object|undefined} obj
 * @param {string}           [path]
 * @return {*} Resolved value, or undefined.
 */
export function getAtPath(obj, path = '') {
	if (!path) {
		return obj;
	}
	const keys = path.split('.');
	let current = obj;
	for (const key of keys) {
		if (!current || typeof current !== 'object') {
			return undefined;
		}
		current = current[key];
	}
	return current;
}

/**
 * Recursively merge a viewport override group onto a Desktop base group.
 * Plain objects merge key by key; arrays, primitives, and atomic keyed maps
 * replace wholesale.
 *
 * @param {*}      baseGroup
 * @param {*}      overrideGroup
 * @param {string} [groupName]
 * @param {string} [prefix]
 * @return {*} Merged value.
 */
export function deepMergeViewportGroup(
	baseGroup,
	overrideGroup,
	groupName = '',
	prefix = ''
) {
	if (overrideGroup === undefined) {
		return baseGroup;
	}
	if (!isPlainObject(overrideGroup) || !isPlainObject(baseGroup)) {
		return overrideGroup;
	}
	if (groupName && prefix && ATOMIC_PATHS.has(`${groupName}.${prefix}`)) {
		return overrideGroup;
	}
	if (groupName && !prefix && ATOMIC_GROUPS.has(groupName)) {
		return { ...baseGroup, ...overrideGroup };
	}

	const merged = { ...baseGroup };
	Object.entries(overrideGroup).forEach(([key, val]) => {
		if (val === undefined) {
			return;
		}
		const nextPath = prefix ? `${prefix}.${key}` : key;
		const fullPath = groupName ? `${groupName}.${nextPath}` : nextPath;
		if (
			!ATOMIC_PATHS.has(fullPath) &&
			isPlainObject(val) &&
			isPlainObject(merged[key])
		) {
			merged[key] = deepMergeViewportGroup(
				merged[key],
				val,
				groupName,
				nextPath
			);
		} else {
			merged[key] = val;
		}
	});
	return merged;
}

/**
 * Apply a partial (or spread-merged) update onto a viewport's override group,
 * stripping keys that match the Desktop base value so legacy `...currentGroup`
 * spreads do not copy untouched Desktop keys into `tablet` or `mobile`.
 *
 * @param {Object} baseGroup         Desktop base attribute group.
 * @param {Object} existingOverrides Current `attributes[viewport][group]`.
 * @param {Object} updates           Incoming update payload.
 * @param {string} [groupName]       Attribute group name for atomic-path lookup.
 * @param {string} [prefix]          Current nested dot path inside the group.
 * @return {Object} Next override group (may be empty `{}`).
 */
export function applyViewportGroupUpdate(
	baseGroup,
	existingOverrides,
	updates,
	groupName = '',
	prefix = ''
) {
	const next = isPlainObject(existingOverrides)
		? { ...existingOverrides }
		: {};

	if (!isPlainObject(updates)) {
		return next;
	}

	Object.entries(updates).forEach(([key, val]) => {
		if (val === undefined) {
			return;
		}
		const nextPath = prefix ? `${prefix}.${key}` : key;
		const fullPath = groupName ? `${groupName}.${nextPath}` : nextPath;
		const baseVal = isPlainObject(baseGroup) ? baseGroup[key] : undefined;

		if (
			!ATOMIC_PATHS.has(fullPath) &&
			isPlainObject(val) &&
			isPlainObject(baseVal)
		) {
			const nested = applyViewportGroupUpdate(
				baseVal,
				next[key],
				val,
				groupName,
				nextPath
			);
			if (Object.keys(nested).length > 0) {
				next[key] = nested;
			} else {
				delete next[key];
			}
			return;
		}

		if (valuesEqual(val, baseVal)) {
			delete next[key];
		} else {
			next[key] = val;
		}
	});

	return next;
}

/**
 * Remove a nested path from a plain object and prune empty ancestor objects.
 *
 * @param {Object}   obj
 * @param {string[]} keys
 * @return {Object} New object with the path removed and empty ancestors pruned.
 */
function deletePathAndPrune(obj, keys) {
	if (!isPlainObject(obj) || keys.length === 0) {
		return obj;
	}
	const [head, ...rest] = keys;
	if (!Object.prototype.hasOwnProperty.call(obj, head)) {
		return obj;
	}
	const next = { ...obj };
	if (rest.length === 0) {
		delete next[head];
		return next;
	}
	const updatedChild = deletePathAndPrune(next[head], rest);
	if (isPlainObject(updatedChild) && Object.keys(updatedChild).length === 0) {
		delete next[head];
	} else {
		next[head] = updatedChild;
	}
	return next;
}

/**
 * Build partial attribute updates that strip legacy `*Mobile` / `*OnMobile`
 * base keys when clearing (or overwriting) their modern `mobile.*` equivalents,
 * so `migrateLegacyMobileAttributes` does not re-inject them on the next render.
 *
 * @param {Object|null|undefined} attributes Block attributes.
 * @param {string}                [group]    Group being cleared, or empty for all.
 * @param {string}                [path]     Dot path inside `group`, or empty.
 * @return {Object} Partial base-group updates (empty if no legacy keys apply).
 */
export function stripLegacyMobileOverrides(attributes, group = '', path = '') {
	const payload = {};
	if (!attributes || typeof attributes !== 'object') {
		return payload;
	}
	if (
		(!group || (group === 'labels' && (!path || path === 'labelCutoff'))) &&
		attributes.labels?.labelCutoffMobile !== undefined
	) {
		const { labelCutoffMobile, ...labels } = attributes.labels;
		payload.labels = labels;
	}
	if (
		(!group || (group === 'tooltip' && (!path || path === 'active'))) &&
		attributes.tooltip?.activeOnMobile !== undefined
	) {
		const { activeOnMobile, ...tooltip } = attributes.tooltip;
		payload.tooltip = tooltip;
	}
	return payload;
}

/**
 * Build a `setAttributes` payload that clears a single viewport override (or
 * an entire group when `path` is omitted) and prunes empty parent objects.
 *
 * @param {Object} attributes Full block attributes.
 * @param {string} viewport   `'tablet'` | `'mobile'`.
 * @param {string} group      Top-level attribute group (e.g. `'independentAxis'`).
 * @param {string} [path]     Optional dot path inside `group` (e.g. `'tickLabels.dx'`).
 * @return {Object} Partial attributes payload for `setAttributes`.
 */
export function clearViewportOverride(attributes, viewport, group, path = '') {
	if (!OVERRIDE_VIEWPORTS.includes(viewport) || !group) {
		return {};
	}
	const payload =
		viewport === 'mobile'
			? stripLegacyMobileOverrides(attributes, group, path)
			: {};

	const currentViewport = attributes?.[viewport];
	if (
		isPlainObject(currentViewport) &&
		Object.prototype.hasOwnProperty.call(currentViewport, group)
	) {
		const keys = path ? [group, ...path.split('.')] : [group];
		payload[viewport] = deletePathAndPrune(currentViewport, keys);
	}

	return payload;
}

/**
 * Build a `setAttributes` payload that clears all overrides for one viewport
 * (or both `tablet` and `mobile` when `viewport` is omitted).
 *
 * @param {string}                [viewport]   `'tablet'` | `'mobile'` | undefined.
 * @param {Object|null|undefined} [attributes] Optional block attributes to strip legacy `*Mobile` keys from.
 * @return {Object} Partial attributes payload for `setAttributes`.
 */
export function clearAllViewportOverrides(viewport, attributes = null) {
	const legacy =
		!viewport || viewport === 'mobile'
			? stripLegacyMobileOverrides(attributes)
			: {};
	if (OVERRIDE_VIEWPORTS.includes(viewport)) {
		return { ...legacy, [viewport]: {} };
	}
	return { ...legacy, mobile: {}, tablet: {} };
}

/**
 * Collect leaf override entries for a single viewport, skipping entries whose
 * value matches the Desktop base value.
 *
 * @param {Object|null|undefined} attributes Block attributes.
 * @param {string}                viewport   `'tablet'` | `'mobile'`.
 * @return {Array<{id: string, viewport: string, group: string, path: string, value: *, desktopValue: *}>} Override entries.
 */
export function listViewportOverrides(attributes, viewport) {
	if (!attributes || !OVERRIDE_VIEWPORTS.includes(viewport)) {
		return [];
	}

	const source = migrateLegacyMobileAttributes(attributes);
	const viewportObj = source?.[viewport];
	if (!isPlainObject(viewportObj)) {
		return [];
	}

	const entries = [];

	const walk = (group, baseNode, overrideNode, prefix) => {
		if (!isPlainObject(overrideNode)) {
			return;
		}
		Object.entries(overrideNode).forEach(([key, val]) => {
			if (val === undefined) {
				return;
			}
			const nextPath = prefix ? `${prefix}.${key}` : key;
			const fullPath = `${group}.${nextPath}`;
			const baseVal = isPlainObject(baseNode) ? baseNode[key] : undefined;

			const isLeaf =
				!isPlainObject(val) ||
				ATOMIC_PATHS.has(fullPath) ||
				DISPLAY_ATOMIC_PATHS.has(fullPath) ||
				!isPlainObject(baseVal);

			if (isLeaf) {
				const effectiveValue = DISPLAY_ATOMIC_PATHS.has(fullPath)
					? deepMergeViewportGroup(baseVal, val, group, nextPath)
					: val;
				if (!valuesEqual(effectiveValue, baseVal)) {
					entries.push({
						id: `${viewport}:${fullPath}`,
						viewport,
						group,
						path: nextPath,
						value: effectiveValue,
						desktopValue: baseVal,
					});
				}
				return;
			}

			walk(group, baseVal, val, nextPath);
		});
	};

	Object.entries(viewportObj).forEach(([group, overrideGroup]) => {
		if (overrideGroup === undefined) {
			return;
		}
		const baseGroup = source[group];

		if (ATOMIC_GROUPS.has(group) || !isPlainObject(overrideGroup)) {
			if (
				isPlainObject(overrideGroup) &&
				Object.keys(overrideGroup).length === 0
			) {
				return;
			}
			if (!valuesEqual(overrideGroup, baseGroup)) {
				entries.push({
					id: `${viewport}:${group}`,
					viewport,
					group,
					path: '',
					value: overrideGroup,
					desktopValue: baseGroup,
				});
			}
			return;
		}

		walk(group, baseGroup, overrideGroup, '');
	});

	return entries;
}

/**
 * Count distinct leaf overrides for Tablet and Mobile.
 *
 * @param {Object|null|undefined} attributes Block attributes.
 * @return {{tablet: number, mobile: number, total: number}} Override counts.
 */
export function countViewportOverrides(attributes) {
	const tablet = listViewportOverrides(attributes, 'tablet').length;
	const mobile = listViewportOverrides(attributes, 'mobile').length;
	return {
		tablet,
		mobile,
		total: tablet + mobile,
	};
}

/**
 * Look up a single override by group and dot path for one viewport.
 *
 * @param {Object|null|undefined} attributes Block attributes.
 * @param {string}                viewport   `'tablet'` | `'mobile'`.
 * @param {string}                group      Top-level attribute group.
 * @param {string}                [path]     Dot path inside `group`.
 * @return {{value: *, desktopValue: *}|null} Override values, or null if inherited.
 */
export function getViewportOverride(attributes, viewport, group, path = '') {
	if (!attributes || !OVERRIDE_VIEWPORTS.includes(viewport) || !group) {
		return null;
	}
	const source = migrateLegacyMobileAttributes(attributes);
	const overrideGroup = source?.[viewport]?.[group];
	if (overrideGroup === undefined) {
		return null;
	}
	const overrideVal = getAtPath(overrideGroup, path);
	if (overrideVal === undefined) {
		return null;
	}
	const desktopVal = getAtPath(source?.[group], path);
	const fullPath = path ? `${group}.${path}` : group;
	const effectiveVal = DISPLAY_ATOMIC_PATHS.has(fullPath)
		? deepMergeViewportGroup(desktopVal, overrideVal, group, path)
		: overrideVal;

	if (valuesEqual(effectiveVal, desktopVal)) {
		return null;
	}
	return {
		value: effectiveVal,
		desktopValue: desktopVal,
	};
}
