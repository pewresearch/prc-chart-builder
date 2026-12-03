/**
 * Decide when a change to the series names is committed.
 *
 * The data table writes chart data on every keystroke, so a header that is
 * being typed passes through names the author never meant ("United States o").
 * The tracker holds a baseline and compares against it only after editing
 * stops and the names stay the same for `delay` ms.
 */
import { findDroppedSeries, recordSeriesSlots } from './series-remap';

const sameKeys = (a, b) =>
	a.length === b.length && a.every((key, index) => key === b[index]);

/**
 * Old name to new name for each column whose header changed in place.
 * When columns were added or removed, positions no longer line up, so there
 * is no guess.
 *
 * @param {string[]} before Series names at the baseline.
 * @param {string[]} after  Series names now.
 * @return {Object<string, string>} Old name to the new name at its column.
 */
export function renamesByPosition(before, after) {
	if (before.length !== after.length) {
		return {};
	}
	const beforeSet = new Set(before);
	const afterSet = new Set(after);
	return Object.fromEntries(
		before
			.map((name, index) => [name, after[index]])
			.filter(
				([from, to]) =>
					from !== to && !afterSet.has(from) && !beforeSet.has(to)
			)
	);
}

/**
 * @param {Object}   options
 * @param {number}   options.delay    Quiet time before a commit, in ms.
 * @param {Function} options.onCommit Receives `{ dropped, slots, keys, renames }` (`renames`: names changed in place) when committed names differ from the baseline.
 * @param {string}   options.family   `'header'` or `'value'`: the kind of name this tracker follows. Header slots carry a `guess`: the new name at the old name's column.
 * @return {{update: Function, setEditing: Function, borrow: Function, pause: Function, reset: Function, dispose: Function}} Tracker.
 */
export function createSeriesCommitTracker({ delay, onCommit, family }) {
	let baseline = null;
	let latest = null;
	let editing = false;
	let paused = false;
	let timer = null;
	let disposed = false;

	const cancel = () => {
		clearTimeout(timer);
		timer = null;
	};

	const commit = () => {
		timer = null;
		if (!baseline || !latest || sameKeys(baseline.keys, latest.keys)) {
			return;
		}
		const dropped = findDroppedSeries(
			baseline.keys,
			latest.keys,
			baseline.attributes,
			family
		);
		const before = new Set(baseline.keys);
		const added = latest.keys.filter((key) => !before.has(key));
		const guesses =
			family === 'header'
				? renamesByPosition(baseline.keys, latest.keys)
				: {};
		const slots = Object.fromEntries(
			Object.entries(recordSeriesSlots(baseline.attributes, dropped)).map(
				([name, slot]) => [
					name,
					{
						...slot,
						added,
						...(guesses[name] && { guess: guesses[name] }),
					},
				]
			)
		);
		const renames = renamesByPosition(baseline.keys, latest.keys);
		baseline = latest;
		onCommit({ dropped, slots, keys: latest.keys, renames });
	};

	const schedule = () => {
		cancel();
		if (!disposed && !editing && !paused) {
			timer = setTimeout(commit, delay);
		}
	};

	return {
		/**
		 * @param {string[]} keys       Current series names.
		 * @param {Object}   attributes Current chart block attributes.
		 * @param {?string}  scope      Settings the names depend on. A new scope is a new baseline, not a rename.
		 */
		update(keys, attributes, scope = null) {
			if (disposed) {
				return;
			}
			paused = false;
			latest = { keys: [...keys], attributes, scope };
			if (
				!baseline ||
				baseline.scope !== scope ||
				sameKeys(baseline.keys, keys)
			) {
				baseline = latest;
				cancel();
				return;
			}
			schedule();
		},
		/**
		 * @param {boolean} isEditing Whether focus is in a header cell.
		 */
		setEditing(isEditing) {
			if (disposed) {
				return;
			}
			editing = isEditing;
			if (editing) {
				cancel();
			} else if (
				latest &&
				baseline &&
				!sameKeys(baseline.keys, latest.keys)
			) {
				schedule();
			}
		},
		/**
		 * Header renames not committed yet, so the chart can draw each new
		 * name with the old name's settings until the commit.
		 *
		 * @return {?{mapping: Object<string, string>, slots: Object}} Old name to new name, and the old names' slots. Null when nothing is pending.
		 */
		borrow() {
			if (family !== 'header' || !baseline || !latest) {
				return null;
			}
			const mapping = renamesByPosition(baseline.keys, latest.keys);
			if (Object.keys(mapping).length === 0) {
				return null;
			}
			return {
				mapping,
				slots: recordSeriesSlots(
					baseline.attributes,
					Object.keys(mapping)
				),
			};
		},
		/**
		 * Hold commits, keeping the baseline, until the next `update`.
		 */
		pause() {
			paused = true;
			cancel();
		},
		reset() {
			cancel();
			baseline = null;
			latest = null;
		},
		/**
		 * Flush a pending commit, then stop the tracker. Unmount during the
		 * quiet window must still record the remap; otherwise the next load
		 * treats the renamed keys as the baseline and orphans the old styles.
		 */
		dispose() {
			if (disposed) {
				return;
			}
			const pending = timer !== null;
			disposed = true;
			cancel();
			if (pending) {
				commit();
			}
		},
	};
}
