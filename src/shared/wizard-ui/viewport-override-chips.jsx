/**
 * Inline viewport override chips for one curated control.
 *
 * Desktop shows a chip per overridden viewport. Its menu switches the preview
 * to that viewport or clears the override. Tablet and Mobile show a one-click
 * clear for their own override. Renders nothing outside the wizard, where no
 * `ViewportChipContext` is provided.
 */
import {
	Button,
	Dropdown,
	Icon,
	MenuGroup,
	MenuItem,
} from '@wordpress/components';
import { createContext, useContext } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { closeSmall, mobile, tablet } from '@wordpress/icons';

import { useViewportAttributes } from '../../chart/edit/hooks/use-viewport-attributes';
import { OVERRIDE_VIEWPORTS } from '../../chart/utils/viewport-overrides';
import {
	VIEWPORT_LABELS,
	describeViewportOverride,
} from '../wizard-chrome/viewport-override-labels';

/** Wizard-provided `{ onSwitchViewport(viewport) }`. Null outside the wizard. */
export const ViewportChipContext = createContext(null);

const VIEWPORT_ICONS = { tablet, mobile };

/**
 * @param {Object}   props
 * @param {string}   props.viewport
 * @param {Object}   props.entry            Described override entry.
 * @param {Function} props.onSwitchViewport
 * @param {Function} props.onClear          `(viewport) => void`.
 * @return {import('react').ReactNode} Desktop chip with its edit/clear menu.
 */
function DesktopChip({ viewport, entry, onSwitchViewport, onClear }) {
	const vpLabel = VIEWPORT_LABELS[viewport];
	return (
		<Dropdown
			className="prc-chart-wizard__viewport-chip-menu"
			popoverProps={{ placement: 'bottom-end' }}
			renderToggle={({ isOpen, onToggle }) => (
				<Button
					size="small"
					className="prc-chart-wizard__viewport-chip"
					aria-expanded={isOpen}
					aria-haspopup="menu"
					showTooltip
					label={sprintf(
						/* translators: 1: viewport name, 2: override value, 3: Desktop value. */
						__(
							'%1$s override: %2$s (Desktop: %3$s)',
							'prc-chart-builder'
						),
						vpLabel,
						entry.formattedValue,
						entry.formattedDesktopValue
					)}
					onClick={onToggle}
				>
					<Icon icon={VIEWPORT_ICONS[viewport]} size={12} />
					<span className="prc-chart-wizard__viewport-chip-value">
						{entry.formattedValue}
					</span>
				</Button>
			)}
			renderContent={({ onClose }) => (
				<MenuGroup label={entry.label}>
					<MenuItem
						onClick={() => {
							onSwitchViewport(viewport);
							onClose();
						}}
					>
						{sprintf(
							/* translators: %s: viewport name. */
							__('Edit on %s', 'prc-chart-builder'),
							vpLabel
						)}
					</MenuItem>
					<MenuItem
						onClick={() => {
							onClear(viewport);
							onClose();
						}}
					>
						{sprintf(
							/* translators: 1: viewport name, 2: Desktop value the control falls back to. */
							__(
								'Clear %1$s override (→ %2$s)',
								'prc-chart-builder'
							),
							vpLabel,
							entry.formattedDesktopValue
						)}
					</MenuItem>
				</MenuGroup>
			)}
		/>
	);
}

/**
 * @param {Object}   props
 * @param {string}   props.viewport
 * @param {Object}   props.entry    Described override entry.
 * @param {Function} props.onClear  `(viewport) => void`.
 * @return {import('react').ReactNode} Tablet/Mobile chip with a one-click clear.
 */
function ViewportChip({ viewport, entry, onClear }) {
	const vpLabel = VIEWPORT_LABELS[viewport];
	return (
		<span className="prc-chart-wizard__viewport-chip is-clearable">
			<Icon icon={VIEWPORT_ICONS[viewport]} size={12} />
			<span className="prc-chart-wizard__viewport-chip-value">
				{sprintf(
					/* translators: %s: Desktop fallback value. */
					__('Desktop: %s', 'prc-chart-builder'),
					entry.formattedDesktopValue
				)}
			</span>
			<Button
				size="small"
				icon={closeSmall}
				className="prc-chart-wizard__viewport-chip-clear"
				showTooltip
				label={sprintf(
					/* translators: 1: viewport name, 2: attribute label, 3: Desktop value the control falls back to. */
					__(
						'Clear %1$s override for %2$s (falls back to %3$s)',
						'prc-chart-builder'
					),
					vpLabel,
					entry.label,
					entry.formattedDesktopValue
				)}
				onClick={() => onClear(viewport)}
			/>
		</span>
	);
}

/**
 * @param {Object}   props
 * @param {Object}   props.attributes    Block attributes.
 * @param {Function} props.setAttributes Block setAttributes.
 * @param {string}   props.group         Attribute group, e.g. `independentAxis`.
 * @param {string}   [props.path]        Dot path inside the group.
 * @return {import('react').ReactNode|null} Override chips, or null when there is nothing to show.
 */
export default function ViewportOverrideChips({
	attributes,
	setAttributes,
	group,
	path = '',
}) {
	const chipContext = useContext(ViewportChipContext);
	const { deviceType, getViewportOverride, clearAttributeForDevice } =
		useViewportAttributes(attributes, setAttributes);

	if (!chipContext) {
		return null;
	}

	const describe = (viewport, override) =>
		describeViewportOverride({
			id: `${viewport}:${group}.${path}`,
			viewport,
			group,
			path,
			value: override.value,
			desktopValue: override.desktopValue,
		});

	const clear = (viewport) => clearAttributeForDevice(group, path, viewport);

	if (deviceType === 'desktop') {
		const chips = OVERRIDE_VIEWPORTS.flatMap((viewport) => {
			const override = getViewportOverride(group, path, viewport);
			return override
				? [{ viewport, entry: describe(viewport, override) }]
				: [];
		});
		if (chips.length === 0) {
			return null;
		}
		return (
			<span className="prc-chart-wizard__viewport-chips">
				{chips.map(({ viewport, entry }) => (
					<DesktopChip
						key={viewport}
						viewport={viewport}
						entry={entry}
						onSwitchViewport={chipContext.onSwitchViewport}
						onClear={clear}
					/>
				))}
			</span>
		);
	}

	const override = getViewportOverride(group, path);
	if (!override) {
		return null;
	}
	return (
		<span className="prc-chart-wizard__viewport-chips">
			<ViewportChip
				viewport={deviceType}
				entry={describe(deviceType, override)}
				onClear={clear}
			/>
		</span>
	);
}

/**
 * Convenience helper returning `(group, path) => <ViewportOverrideChips ... />`.
 *
 * @param {Object}   attributes    Block attributes.
 * @param {Function} setAttributes Block setAttributes.
 * @return {Function} Render helper `(group, path) => ReactNode`.
 */
export function useViewportChips(attributes, setAttributes) {
	return (group, path) => (
		<ViewportOverrideChips
			attributes={attributes}
			setAttributes={setAttributes}
			group={group}
			path={path}
		/>
	);
}
