/**
 * Scrollable summary popover listing every Tablet and Mobile attribute override,
 * with Desktop -> Viewport value diffs, jump-to-panel navigation, single-item
 * clearing, and per-viewport reset-all.
 */
import { Button, Popover } from '@wordpress/components';
import { useEffect, useMemo, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { closeSmall } from '@wordpress/icons';

import { listViewportOverrides } from '../../chart/utils/viewport-overrides';
import {
	OVERRIDE_SECTIONS,
	VIEWPORT_LABELS,
	describeViewportOverride,
} from './viewport-override-labels';

/**
 * @param {Object}        props
 * @param {Object}        props.chartAttributes
 * @param {string}        props.activeViewport  `'desktop'` | `'tablet'` | `'mobile'`.
 * @param {HTMLElement}   [props.anchor]        Popover anchor element.
 * @param {Function}      props.onClose
 * @param {Function}      props.onClearOverride `(viewport, group, path) => void`.
 * @param {Function}      props.onClearViewport `(viewport?) => void`.
 * @param {Function|null} [props.onNavigate]    `({ tab, panelId, viewport }) => void`.
 * @return {import('react').ReactNode} The overrides popover.
 */
export default function ViewportOverridesPopover({
	chartAttributes,
	activeViewport,
	anchor,
	onClose,
	onClearOverride,
	onClearViewport,
	onNavigate = null,
}) {
	const [filter, setFilter] = useState(() =>
		activeViewport === 'tablet' || activeViewport === 'mobile'
			? activeViewport
			: 'all'
	);
	const [confirmClearAll, setConfirmClearAll] = useState(false);

	const tabletEntries = useMemo(
		() =>
			listViewportOverrides(chartAttributes, 'tablet').map(
				describeViewportOverride
			),
		[chartAttributes]
	);
	const mobileEntries = useMemo(
		() =>
			listViewportOverrides(chartAttributes, 'mobile').map(
				describeViewportOverride
			),
		[chartAttributes]
	);
	const allEntries = useMemo(
		() => [...tabletEntries, ...mobileEntries],
		[tabletEntries, mobileEntries]
	);

	// Reset confirmation when switching filters or counts change.
	useEffect(() => {
		setConfirmClearAll(false);
	}, [filter, allEntries.length]);

	let visibleEntries = allEntries;
	if (filter === 'tablet') {
		visibleEntries = tabletEntries;
	} else if (filter === 'mobile') {
		visibleEntries = mobileEntries;
	}

	const groupedSections = useMemo(() => {
		return OVERRIDE_SECTIONS.map((section) => ({
			...section,
			items: visibleEntries.filter((item) => item.section === section.id),
		})).filter((section) => section.items.length > 0);
	}, [visibleEntries]);

	const clearTargetViewport = filter === 'all' ? undefined : filter;
	const clearTargetCount = visibleEntries.length;

	const clearAllLabel = (() => {
		if (filter === 'tablet') {
			return sprintf(
				/* translators: %d: number of tablet overrides. */
				__('Clear all tablet (%d)', 'prc-chart-builder'),
				clearTargetCount
			);
		}
		if (filter === 'mobile') {
			return sprintf(
				/* translators: %d: number of mobile overrides. */
				__('Clear all mobile (%d)', 'prc-chart-builder'),
				clearTargetCount
			);
		}
		return sprintf(
			/* translators: %d: total number of viewport overrides. */
			__('Clear all overrides (%d)', 'prc-chart-builder'),
			clearTargetCount
		);
	})();

	const handleClearAllClick = () => {
		if (clearTargetCount > 1 && !confirmClearAll) {
			setConfirmClearAll(true);
			return;
		}
		onClearViewport(clearTargetViewport);
		setConfirmClearAll(false);
	};

	return (
		<Popover
			className="prc-chart-wizard__overrides-popover"
			anchor={anchor}
			placement="top-start"
			offset={8}
			onClose={onClose}
			focusOnMount="firstElement"
			shift
		>
			<div className="prc-chart-wizard__overrides-popover-body">
				<div className="prc-chart-wizard__overrides-popover-header">
					<span className="prc-chart-wizard__overrides-popover-title">
						{__('Viewport overrides', 'prc-chart-builder')}
					</span>
					<Button
						size="small"
						icon={closeSmall}
						label={__('Close overrides', 'prc-chart-builder')}
						onClick={onClose}
					/>
				</div>

				<div
					className="prc-chart-wizard__overrides-popover-filters"
					role="tablist"
					aria-label={__(
						'Filter overrides by viewport',
						'prc-chart-builder'
					)}
				>
					{[
						{
							id: 'all',
							label: sprintf(
								/* translators: %d: total override count. */
								__('All (%d)', 'prc-chart-builder'),
								allEntries.length
							),
						},
						{
							id: 'tablet',
							label: sprintf(
								/* translators: %d: tablet override count. */
								__('Tablet (%d)', 'prc-chart-builder'),
								tabletEntries.length
							),
						},
						{
							id: 'mobile',
							label: sprintf(
								/* translators: %d: mobile override count. */
								__('Mobile (%d)', 'prc-chart-builder'),
								mobileEntries.length
							),
						},
					].map((tab) => (
						<button
							key={tab.id}
							type="button"
							role="tab"
							aria-selected={filter === tab.id}
							className={`prc-chart-wizard__overrides-filter${
								filter === tab.id ? ' is-active' : ''
							}`}
							onClick={() => setFilter(tab.id)}
						>
							{tab.label}
						</button>
					))}
				</div>

				<div className="prc-chart-wizard__overrides-popover-list">
					{groupedSections.length === 0 ? (
						<p className="prc-chart-wizard__overrides-empty">
							{__(
								'No overrides for this viewport. All settings inherit from Desktop.',
								'prc-chart-builder'
							)}
						</p>
					) : (
						groupedSections.map((section) => (
							<div
								key={section.id}
								className="prc-chart-wizard__overrides-group"
							>
								<div className="prc-chart-wizard__overrides-group-title">
									{section.label}
								</div>
								<ul className="prc-chart-wizard__overrides-items">
									{section.items.map((item) => {
										const vpLabel =
											VIEWPORT_LABELS[item.viewport];
										return (
											<li
												key={item.id}
												className="prc-chart-wizard__overrides-item"
											>
												<div className="prc-chart-wizard__overrides-item-main">
													{onNavigate ? (
														<button
															type="button"
															className="prc-chart-wizard__overrides-item-link"
															onClick={() =>
																onNavigate({
																	tab: item.tab,
																	panelId:
																		item.panelId,
																	viewport:
																		item.viewport,
																})
															}
														>
															{item.label}
														</button>
													) : (
														<span className="prc-chart-wizard__overrides-item-label">
															{item.label}
														</span>
													)}
													{filter === 'all' && (
														<span className="prc-chart-wizard__overrides-item-vp">
															{vpLabel}
														</span>
													)}
												</div>
												<div className="prc-chart-wizard__overrides-item-values">
													<span className="prc-chart-wizard__overrides-val-desktop">
														{
															item.formattedDesktopValue
														}
													</span>
													<span
														className="prc-chart-wizard__overrides-val-arrow"
														aria-hidden="true"
													>
														→
													</span>
													<span className="prc-chart-wizard__overrides-val-override">
														{item.formattedValue}
													</span>
												</div>
												<Button
													size="small"
													icon={closeSmall}
													className="prc-chart-wizard__overrides-item-clear"
													label={sprintf(
														/* translators: 1: viewport name, 2: attribute label, 3: desktop fallback value. */
														__(
															'Clear %1$s override for %2$s (falls back to %3$s)',
															'prc-chart-builder'
														),
														vpLabel,
														item.label,
														item.formattedDesktopValue
													)}
													onClick={() =>
														onClearOverride(
															item.viewport,
															item.group,
															item.path
														)
													}
												/>
											</li>
										);
									})}
								</ul>
							</div>
						))
					)}
				</div>

				{clearTargetCount > 0 && (
					<div className="prc-chart-wizard__overrides-popover-footer">
						{confirmClearAll ? (
							<div className="prc-chart-wizard__overrides-confirm">
								<span className="prc-chart-wizard__overrides-confirm-text">
									{__(
										'Reset to Desktop?',
										'prc-chart-builder'
									)}
								</span>
								<Button
									size="small"
									variant="tertiary"
									onClick={() => setConfirmClearAll(false)}
								>
									{__('Cancel', 'prc-chart-builder')}
								</Button>
								<Button
									size="small"
									variant="secondary"
									isDestructive
									onClick={handleClearAllClick}
								>
									{__('Confirm clear', 'prc-chart-builder')}
								</Button>
							</div>
						) : (
							<Button
								size="small"
								variant="secondary"
								isDestructive
								onClick={handleClearAllClick}
							>
								{clearAllLabel}
							</Button>
						)}
					</div>
				)}
			</div>
		</Popover>
	);
}
