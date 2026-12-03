/**
 * Record series a committed data change dropped in `pendingSeriesRemap`.
 */
import { useDispatch } from '@wordpress/data';
import { useEffect, useRef } from '@wordpress/element';

import { createSeriesCommitTracker } from '../../utils/series-commit-tracker';
import { mergePendingSeries } from '../../utils/series-remap';

export const SERIES_COMMIT_DELAY = 1500;

const focusIsIn = (doc, selector) =>
	Boolean(doc?.activeElement?.closest?.(selector));

/**
 * Also publishes header renames that are not committed yet to the chart
 * store, so the preview keeps each column's style while its header is typed.
 *
 * @param {Object}   options
 * @param {string}   options.clientId      Chart block client ID.
 * @param {string[]} options.keys          Series names from the table header.
 * @param {?Object}  options.valueKeys     `{ keys, scope }` for series named by table cells, or null.
 * @param {boolean}  options.enabled       False while the table data is not usable. Detection pauses and keeps its baseline.
 * @param {Object}   options.attributes    Chart block attributes.
 * @param {Function} options.setAttributes Chart block setAttributes.
 * @param {Object}   options.rootRef       Ref to the chart block element.
 */
export function useSeriesRemapDetection({
	clientId,
	keys,
	valueKeys = null,
	enabled,
	attributes,
	setAttributes,
	rootRef,
}) {
	const { setSeriesPreviewTyping } = useDispatch('prc-chart-builder/chart');
	const publishedRef = useRef(null);
	const latest = useRef({});
	latest.current = {
		attributes,
		setAttributes,
		publishTyping: () => {
			const borrow = trackersRef.current.header.borrow();
			if (
				JSON.stringify(borrow) === JSON.stringify(publishedRef.current)
			) {
				return;
			}
			publishedRef.current = borrow;
			setSeriesPreviewTyping(clientId, borrow);
		},
	};
	// Shared across both trackers so a second commit merges onto the first
	// write before attributes re-render. Sync from attributes only after
	// render so an in-flight pair of commits is not wiped.
	const pendingRef = useRef(attributes.pendingSeriesRemap ?? {});

	const trackersRef = useRef(null);
	if (!trackersRef.current) {
		const record = (source) => (commit) => {
			const { setAttributes: set, publishTyping } = latest.current;
			if (!source) {
				publishTyping();
			}
			const slots = source
				? Object.fromEntries(
						Object.entries(commit.slots).map(([name, slot]) => [
							name,
							{ ...slot, source },
						])
					)
				: commit.slots;
			const pending = pendingRef.current ?? {};
			const next = mergePendingSeries(
				pending,
				{ ...commit, slots },
				source
			);
			if (JSON.stringify(next) === JSON.stringify(pending)) {
				return;
			}
			pendingRef.current = next;
			// Its own undo step: the record lands after a delay, so folding
			// it into the last change can attach it to an unrelated edit.
			set({ pendingSeriesRemap: next });
		};
		trackersRef.current = {
			header: createSeriesCommitTracker({
				delay: SERIES_COMMIT_DELAY,
				onCommit: record(null),
				family: 'header',
			}),
			value: createSeriesCommitTracker({
				delay: SERIES_COMMIT_DELAY,
				onCommit: record('value'),
				family: 'value',
			}),
		};
	}

	useEffect(() => {
		pendingRef.current = attributes.pendingSeriesRemap ?? {};
	}, [attributes.pendingSeriesRemap]);

	useEffect(
		() => () => {
			trackersRef.current.header.dispose();
			trackersRef.current.value.dispose();
		},
		[]
	);

	// Attributes are a dependency so the baseline picks up style edits made
	// while the names are unchanged.
	useEffect(() => {
		const tracker = trackersRef.current.header;
		if (!enabled) {
			tracker.pause();
			return;
		}
		if (keys.length > 0) {
			tracker.update(keys, attributes);
			latest.current.publishTyping();
		}
	}, [enabled, keys, attributes]);

	useEffect(() => {
		const tracker = trackersRef.current.value;
		if (!valueKeys) {
			tracker.reset();
			return;
		}
		if (!enabled) {
			tracker.pause();
			return;
		}
		if (valueKeys.keys.length > 0) {
			tracker.update(valueKeys.keys, attributes, valueKeys.scope);
		}
	}, [enabled, valueKeys, attributes]);

	useEffect(() => {
		const docs = new Set([rootRef.current?.ownerDocument, document]);
		let focusTimer = null;
		const onFocusChange = () => {
			// focusout fires before the next element takes focus.
			clearTimeout(focusTimer);
			focusTimer = setTimeout(() => {
				focusTimer = null;
				const inDocs = (selector) =>
					[...docs].some((doc) => focusIsIn(doc, selector));
				trackersRef.current.header.setEditing(inDocs('thead'));
				// Cell values are typed in the body; a click from one cell to
				// the next must not commit a half-typed label.
				trackersRef.current.value.setEditing(inDocs('table'));
			}, 0);
		};
		docs.forEach((doc) => {
			doc?.addEventListener('focusin', onFocusChange);
			doc?.addEventListener('focusout', onFocusChange);
		});
		return () => {
			clearTimeout(focusTimer);
			docs.forEach((doc) => {
				doc?.removeEventListener('focusin', onFocusChange);
				doc?.removeEventListener('focusout', onFocusChange);
			});
		};
	}, [rootRef]);
}
