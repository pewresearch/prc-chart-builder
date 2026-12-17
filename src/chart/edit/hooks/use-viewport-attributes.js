/**
 * Custom hook for viewport-aware attribute management
 * Provides helpers for getting/setting/clearing attributes based on the active
 * wizard preview viewport or WordPress editor device preview mode.
 */

// TODO: add to prc scripts so that it's available to all components
import { useSelect } from '@wordpress/data';
import { useCallback } from '@wordpress/element';

import {
	applyViewportGroupUpdate,
	clearAllViewportOverrides,
	clearViewportOverride,
	deepMergeViewportGroup,
	getAtPath,
	getViewportOverride as getViewportOverrideEntry,
	stripLegacyMobileOverrides,
} from '../../utils/viewport-overrides';

/**
 * Get the current device type: the chart wizard's preview viewport while it
 * sets one, otherwise the WordPress editor device type.
 * @return {string} 'desktop' | 'tablet' | 'mobile'
 */
export function useDeviceType() {
	return useSelect((select) => {
		// Read by store name: the controller and chart blocks ship as separate
		// bundles, so a module-level React context would not be shared.
		const previewDeviceType = select(
			'prc-chart-builder/controller'
		)?.getPreviewDeviceType?.();
		if (previewDeviceType) {
			return previewDeviceType;
		}
		// Admin wizard / non-editor hosts may not register core/editor.
		const type = select('core/editor')?.getDeviceType?.();
		return type ? type.toLowerCase() : 'desktop';
	}, []);
}

/**
 * Hook that provides viewport-aware attribute helpers
 * @param {Object}   attributes    - Block attributes
 * @param {Function} setAttributes - Block setAttributes function
 * @return {Object} Helper functions for viewport-aware attribute management
 */
export function useViewportAttributes(attributes, setAttributes) {
	const deviceType = useDeviceType();

	/**
	 * Get current value for an attribute, checking viewport override first.
	 * Supports single keys (`'title'`) and nested dot paths (`'tickLabels.dx'`).
	 * @param {string} attributeGroup - The attribute group (e.g., 'metadata', 'layout')
	 * @param {string} [attributeKey] - Optional attribute key or dot path
	 * @return {*} The current value (viewport override if exists, otherwise default)
	 */
	// Group reads build a merged object, so callers memoizing on this function
	// need it to hold its identity until the attributes or device change.
	const getCurrentValue = useCallback(
		(attributeGroup, attributeKey) => {
			const baseGroup = attributes[attributeGroup] || {};
			const viewportOverrides =
				deviceType !== 'desktop'
					? attributes[deviceType]?.[attributeGroup]
					: undefined;

			if (!attributeKey) {
				return viewportOverrides !== undefined
					? deepMergeViewportGroup(
							baseGroup,
							viewportOverrides,
							attributeGroup
						)
					: baseGroup;
			}

			if (deviceType !== 'desktop' && viewportOverrides !== undefined) {
				const overrideVal = getAtPath(viewportOverrides, attributeKey);
				if (overrideVal !== undefined) {
					const baseVal = getAtPath(baseGroup, attributeKey);
					return deepMergeViewportGroup(
						baseVal,
						overrideVal,
						attributeGroup,
						attributeKey
					);
				}
			}

			return getAtPath(baseGroup, attributeKey);
		},
		[attributes, deviceType]
	);

	/**
	 * Update attribute for the current device.
	 * Routes updates to viewport override (mobile/tablet) or default attributes (desktop).
	 * On mobile/tablet, keys matching desktop are stripped and empty groups pruned.
	 * @param {string} attributeGroup - The attribute group (e.g., 'metadata', 'layout')
	 * @param {Object} updates        - Key-value pairs of attributes to update
	 */
	const updateAttributeForDevice = useCallback(
		(attributeGroup, updates) => {
			if (deviceType === 'desktop' || !deviceType) {
				// Desktop: update default attributes
				setAttributes({
					[attributeGroup]: {
						...attributes[attributeGroup],
						...updates,
					},
				});
				return;
			}

			// Mobile/Tablet: apply only keys that differ from desktop and prune empty groups.
			const currentViewportOverrides = attributes[deviceType] || {};
			const currentGroupOverrides =
				currentViewportOverrides[attributeGroup] || {};
			const nextGroupOverrides = applyViewportGroupUpdate(
				attributes[attributeGroup] || {},
				currentGroupOverrides,
				updates,
				attributeGroup
			);

			const nextViewport = { ...currentViewportOverrides };
			if (Object.keys(nextGroupOverrides).length > 0) {
				nextViewport[attributeGroup] = nextGroupOverrides;
			} else {
				delete nextViewport[attributeGroup];
			}

			let legacyStrip = {};
			if (deviceType === 'mobile') {
				let legacyPath = '__none__';
				if (
					Object.prototype.hasOwnProperty.call(
						updates || {},
						'labelCutoff'
					)
				) {
					legacyPath = 'labelCutoff';
				} else if (
					Object.prototype.hasOwnProperty.call(
						updates || {},
						'active'
					)
				) {
					legacyPath = 'active';
				}
				legacyStrip = stripLegacyMobileOverrides(
					attributes,
					attributeGroup,
					legacyPath
				);
			}

			setAttributes({
				...legacyStrip,
				[deviceType]: nextViewport,
			});
		},
		[attributes, deviceType, setAttributes]
	);

	/**
	 * Clear a single viewport override (or an entire group when `path` is omitted),
	 * restoring the Desktop base value without touching Desktop.
	 * @param {string} attributeGroup
	 * @param {string} [path]
	 * @param {string} [targetViewport] Defaults to the current `deviceType`.
	 */
	const clearAttributeForDevice = useCallback(
		(attributeGroup, path = '', targetViewport = deviceType) => {
			const payload = clearViewportOverride(
				attributes,
				targetViewport,
				attributeGroup,
				path
			);
			if (Object.keys(payload).length > 0) {
				setAttributes(payload);
			}
		},
		[attributes, deviceType, setAttributes]
	);

	/**
	 * Clear all overrides for a single viewport (or both tablet and mobile when omitted).
	 * @param {string} [targetViewport]
	 */
	const clearViewportOverrides = useCallback(
		(targetViewport) => {
			setAttributes(
				clearAllViewportOverrides(targetViewport, attributes)
			);
		},
		[attributes, setAttributes]
	);

	/**
	 * Read `{ value, desktopValue }` if `group`/`path` is overridden on `targetViewport`,
	 * or `null` when inherited from Desktop.
	 * @param {string} attributeGroup
	 * @param {string} [path]
	 * @param {string} [targetViewport] Defaults to the current `deviceType`.
	 * @return {{value: *, desktopValue: *}|null}
	 */
	const getViewportOverride = useCallback(
		(attributeGroup, path = '', targetViewport = deviceType) =>
			getViewportOverrideEntry(
				attributes,
				targetViewport,
				attributeGroup,
				path
			),
		[attributes, deviceType]
	);

	return {
		deviceType,
		getCurrentValue,
		updateAttributeForDevice,
		clearAttributeForDevice,
		clearViewportOverrides,
		getViewportOverride,
	};
}
