/**
 * WordPress Dependencies
 */
import { PanelBody } from '@wordpress/components';
import { useContext } from '@wordpress/element';
import { _n, sprintf } from '@wordpress/i18n';

/**
 * Internal Dependencies
 */
import { ViewportChipContext } from '../../shared/wizard-ui/viewport-override-chips';
import { useFocusedPanel } from './hooks/inspector-focus-context';

/**
 * PanelBody whose open state lives in the nearest InspectorFocusProvider,
 * for panels that render conditionally and so cannot call the hook inline.
 *
 * @param {Object}                    props
 * @param {string}                    props.panelId         Unique panel ID for the provider's open-state map.
 * @param {boolean}                   [props.initialOpen]   Open state before the user toggles the panel.
 * @param {number}                    [props.overrideCount] Viewport overrides inside this panel, shown as a count pill.
 * @param {string}                    [props.title]
 * @param {import('react').ReactNode} props.children
 */
export default function FocusedPanelBody({
	panelId,
	initialOpen,
	overrideCount,
	title,
	children,
	...props
}) {
	const { isOpen, panelRef, onToggle } = useFocusedPanel(panelId, {
		initialOpen,
	});
	const chipContext = useContext(ViewportChipContext);
	const effectiveOverrideCount =
		overrideCount !== undefined
			? overrideCount
			: chipContext?.panelOverrideCounts?.[panelId] || 0;
	const panelTitle =
		effectiveOverrideCount > 0 ? (
			<>
				{title}
				<span
					className="prc-chart-modal__panel-override-count"
					aria-hidden="true"
				>
					{effectiveOverrideCount}
				</span>
				<span className="screen-reader-text">
					{sprintf(
						/* translators: %d: number of viewport overrides in this panel. */
						_n(
							', %d viewport override',
							', %d viewport overrides',
							effectiveOverrideCount,
							'prc-chart-builder'
						),
						effectiveOverrideCount
					)}
				</span>
			</>
		) : (
			title
		);
	return (
		<PanelBody
			{...props}
			title={panelTitle}
			ref={panelRef}
			opened={isOpen}
			onToggle={onToggle}
		>
			{children}
		</PanelBody>
	);
}
