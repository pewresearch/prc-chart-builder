/* eslint-disable no-param-reassign */
/**
 * WordPress Dependencies
 */
import { createReduxStore, register } from '@wordpress/data';

/**
 * LocalStorage key for persisting copied styles across windows/tabs
 */
const STORAGE_KEY = 'prc-chart-builder-copied-styles';

/**
 * Get copied styles from localStorage (for cross-window persistence)
 */
const getStoredStyles = () => {
	try {
		const stored = window.localStorage.getItem(STORAGE_KEY);
		if (stored) {
			const parsed = JSON.parse(stored);
			// Check if the stored data is still valid (less than 24 hours old)
			if (parsed.timestamp && Date.now() - parsed.timestamp < 86400000) {
				return parsed.styles;
			}
		}
	} catch (e) {
		// eslint-disable-next-line no-console
		console.warn('Failed to read copied styles from localStorage:', e);
	}
	return null;
};

/**
 * Save copied styles to localStorage (for cross-window persistence)
 *
 * @param {Object} styles Copied chart styles.
 */
const saveStylesToStorage = (styles) => {
	try {
		window.localStorage.setItem(
			STORAGE_KEY,
			JSON.stringify({
				styles,
				timestamp: Date.now(),
			})
		);
	} catch (e) {
		// eslint-disable-next-line no-console
		console.warn('Failed to save copied styles to localStorage:', e);
	}
};

/**
 * Check if there are stored styles available (from any window)
 */
const hasStoredStyles = () => {
	const styles = getStoredStyles();
	return styles !== null && Object.keys(styles).length > 0;
};

/**
 * Initialize state from localStorage if available
 */
const getInitialState = () => {
	const storedStyles = getStoredStyles();
	return {
		isCopied: storedStyles !== null && Object.keys(storedStyles).length > 0,
		copiedStyles: storedStyles || {},
		seriesPreviews: {},
	};
};

const NO_SERIES_PREVIEW = {};

/**
 * Merge a change into one chart's unsaved series preview.
 *
 * @param {Object} state    Store state.
 * @param {string} clientId Chart block client ID.
 * @param {Object} change   Preview keys to set.
 * @return {Object} New state.
 */
const withSeriesPreview = (state, clientId, change) => ({
	...state,
	seriesPreviews: {
		...state.seriesPreviews,
		[clientId]: { ...state.seriesPreviews?.[clientId], ...change },
	},
});

const store = createReduxStore('prc-chart-builder/chart', {
	reducer: (state = getInitialState(), action) => {
		switch (action.type) {
			case 'COPY_CHART_STYLES':
				// Also save to localStorage for cross-window persistence
				saveStylesToStorage(action.payload);
				return {
					...state,
					isCopied: true,
					copiedStyles: action.payload,
				};
			case 'REFRESH_FROM_STORAGE':
				// Refresh state from localStorage (useful when window gains focus)
				const storedStyles = getStoredStyles();
				if (storedStyles) {
					return {
						...state,
						isCopied: true,
						copiedStyles: storedStyles,
					};
				}
				return state;
			case 'CLEAR_COPIED_STYLES':
				try {
					window.localStorage.removeItem(STORAGE_KEY);
				} catch (e) {
					// Ignore storage errors
				}
				return {
					...state,
					isCopied: false,
					copiedStyles: {},
				};
			case 'SET_SERIES_PREVIEW':
				return withSeriesPreview(state, action.clientId, action.change);
			default:
				return state;
		}
	},
	actions: {
		copyChartStyles(styles) {
			return {
				type: 'COPY_CHART_STYLES',
				payload: styles,
			};
		},
		refreshFromStorage() {
			return {
				type: 'REFRESH_FROM_STORAGE',
			};
		},
		clearCopiedStyles() {
			return {
				type: 'CLEAR_COPIED_STYLES',
			};
		},
		/**
		 * @param {string}  clientId Chart block client ID.
		 * @param {?Object} typing   `{ mapping, slots }` for a header rename not committed yet, or null.
		 */
		setSeriesPreviewTyping(clientId, typing) {
			return {
				type: 'SET_SERIES_PREVIEW',
				clientId,
				change: { typing },
			};
		},
		/**
		 * @param {string}  clientId Chart block client ID.
		 * @param {?Object} choices  Remap banner choices by row key, or null to use the defaults.
		 */
		setSeriesRemapChoices(clientId, choices) {
			return {
				type: 'SET_SERIES_PREVIEW',
				clientId,
				change: { choices },
			};
		},
	},
	selectors: {
		getCopiedStylesStatus(state) {
			// Also check localStorage in case styles were copied in another window
			if (!state.isCopied) {
				return hasStoredStyles();
			}
			return state.isCopied;
		},
		getCopiedStyles(state) {
			// Prefer state, but fall back to localStorage for cross-window support
			if (
				state.copiedStyles &&
				Object.keys(state.copiedStyles).length > 0
			) {
				return state.copiedStyles;
			}
			return getStoredStyles() || {};
		},
		/**
		 * Unsaved series styles a chart borrows while series are renamed.
		 *
		 * @param {Object} state    Store state.
		 * @param {string} clientId Chart block client ID.
		 * @return {{typing: ?Object, choices: ?Object}} Preview state for the chart.
		 */
		getSeriesPreview(state, clientId) {
			return state.seriesPreviews?.[clientId] ?? NO_SERIES_PREVIEW;
		},
	},
});

// Register the store
register(store);

export default store;
