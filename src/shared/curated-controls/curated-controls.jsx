/**
 * Curated chart controls for the Configure / Style Chart step (PRC-527).
 *
 * Tabbed sections: Appearance, Data, Text, and an optional chart-type tab.
 * Shared by the admin Chart Library wizard and the chart CPT Controller host.
 */
import { useEffect, useMemo, useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';

import {
	InspectorFocusProvider,
	useInspectorFocus,
} from '../../chart/edit/hooks/inspector-focus-context';
import { useDeviceType } from '../../chart/edit/hooks/use-viewport-attributes';
import { getOverrideScope } from '../../chart/utils/viewport-overrides';
import { countOverridesBy } from '../wizard-chrome/viewport-override-labels';
import { handleTabKeyDown } from '../wizard-ui/tab-keyboard';
import { ViewportChipContext } from '../wizard-ui/viewport-override-chips';
import AppearanceTab from './appearance-tab';
import ChartTypeTab from './chart-type-tab';
import { getChartTypeTabMeta } from './chart-type-tab-meta';
import DataTab from './data-tab';
import TextTab from './text-tab';

/**
 * @param {Object}   props
 * @param {string}   props.id
 * @param {string}   props.label
 * @param {boolean}  props.isActive
 * @param {Function} props.onSelect
 * @param {Function} props.onKeyDown
 * @param {number}   [props.overrideCount] Overrides in this tab for the edited viewport scope.
 */
function ConfigureTab({
	id,
	label,
	isActive,
	onSelect,
	onKeyDown,
	overrideCount = 0,
}) {
	return (
		<button
			type="button"
			role="tab"
			id={`prc-chart-configure-tab-${id}`}
			aria-selected={isActive}
			aria-controls={`prc-chart-configure-panel-${id}`}
			tabIndex={isActive ? 0 : -1}
			className={[
				'prc-chart-modal__tab',
				'prc-chart-modal__configure-tab',
				isActive && 'prc-chart-modal__tab--active',
			]
				.filter(Boolean)
				.join(' ')}
			onClick={() => onSelect(id)}
			onKeyDown={onKeyDown}
		>
			{label}
			{overrideCount > 0 && (
				<>
					<span
						className="prc-chart-modal__configure-tab-count"
						aria-hidden="true"
					>
						{overrideCount}
					</span>
					<span className="screen-reader-text">
						{sprintf(
							/* translators: %d: number of viewport overrides in this tab. */
							_n(
								', %d viewport override',
								', %d viewport overrides',
								overrideCount,
								'prc-chart-builder'
							),
							overrideCount
						)}
					</span>
				</>
			)}
		</button>
	);
}

/**
 * Focuses a target panel inside InspectorFocusProvider when triggered from
 * outside (e.g. clicking an item in ViewportOverridesPopover).
 *
 * @param {Object}      props
 * @param {string|null} [props.panelId]
 * @param {number|null} [props.token]
 */
function PanelNavigationBridge({ panelId, token }) {
	const focus = useInspectorFocus();
	useEffect(() => {
		if (panelId && token && focus?.focusPanels) {
			focus.focusPanels([panelId]);
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [panelId, token]);
	return null;
}

/**
 * @param {Object}      props
 * @param {Object}      props.chartAttributes    Current chart attributes.
 * @param {Function}    props.onChange           `(nextChartAttributes) => void`.
 * @param {Object|null} [props.navigationTarget] `{ tab, panelId, token }` to switch tab and open a panel.
 * @param {Function}    [props.onSwitchViewport] `(viewport) => void` to edit another viewport from an override chip.
 */
export default function CuratedControls({
	chartAttributes,
	onChange,
	navigationTarget = null,
	onSwitchViewport = null,
}) {
	const deviceType = useDeviceType();
	const tabOverrideCounts = useMemo(
		() =>
			countOverridesBy(
				chartAttributes,
				getOverrideScope(deviceType),
				'tab'
			),
		[chartAttributes, deviceType]
	);

	const panelOverrideCounts = useMemo(
		() =>
			countOverridesBy(
				chartAttributes,
				getOverrideScope(deviceType),
				'panelId'
			),
		[chartAttributes, deviceType]
	);

	const viewportChipContextValue = useMemo(
		() => ({ onSwitchViewport, panelOverrideCounts }),
		[onSwitchViewport, panelOverrideCounts]
	);

	const chartTypeTab = useMemo(
		() => getChartTypeTabMeta(chartAttributes),
		[chartAttributes]
	);

	const tabs = useMemo(() => {
		const base = [
			{
				id: 'appearance',
				label: __('Appearance', 'prc-chart-builder'),
			},
			{ id: 'data', label: __('Data', 'prc-chart-builder') },
			{ id: 'text', label: __('Text', 'prc-chart-builder') },
		];
		if (chartTypeTab) {
			base.push({
				id: 'chart-type',
				label: chartTypeTab.label,
			});
		}
		return base;
	}, [chartTypeTab]);

	const [activeTab, setActiveTab] = useState('appearance');

	useEffect(() => {
		if (!tabs.some((tab) => tab.id === activeTab)) {
			setActiveTab('appearance');
		}
	}, [tabs, activeTab]);

	useEffect(() => {
		if (
			navigationTarget?.tab &&
			tabs.some((tab) => tab.id === navigationTarget.tab)
		) {
			setActiveTab(navigationTarget.tab);
		}
	}, [navigationTarget, tabs]);

	const setAttributes = (updates) =>
		onChange({ ...chartAttributes, ...updates });

	return (
		<div className="prc-chart-modal__configure-tabs">
			<div
				className="prc-chart-modal__tab-bar prc-chart-modal__configure-tab-bar"
				role="tablist"
				aria-label={__('Chart style sections', 'prc-chart-builder')}
			>
				{tabs.map((tab) => (
					<ConfigureTab
						key={tab.id}
						id={tab.id}
						label={tab.label}
						isActive={activeTab === tab.id}
						onSelect={setActiveTab}
						overrideCount={tabOverrideCounts[tab.id] || 0}
						onKeyDown={(event) =>
							handleTabKeyDown(event, {
								tabIds: tabs.map((entry) => entry.id),
								activeId: activeTab,
								onSelect: setActiveTab,
							})
						}
					/>
				))}
			</div>

			<div
				id={`prc-chart-configure-panel-${activeTab}`}
				role="tabpanel"
				aria-labelledby={`prc-chart-configure-tab-${activeTab}`}
				className="prc-chart-modal__configure-tab-content"
			>
				<ViewportChipContext.Provider value={viewportChipContextValue}>
					<InspectorFocusProvider exclusive>
						<PanelNavigationBridge
							panelId={navigationTarget?.panelId}
							token={navigationTarget?.token}
						/>
						{activeTab === 'appearance' && (
							<AppearanceTab
								chartAttributes={chartAttributes}
								setAttributes={setAttributes}
							/>
						)}
						{activeTab === 'data' && (
							<DataTab
								chartAttributes={chartAttributes}
								onChange={onChange}
								setAttributes={setAttributes}
							/>
						)}
						{activeTab === 'text' && (
							<TextTab
								chartAttributes={chartAttributes}
								setAttributes={setAttributes}
							/>
						)}
						{activeTab === 'chart-type' && chartTypeTab && (
							<ChartTypeTab
								chartAttributes={chartAttributes}
								setAttributes={setAttributes}
							/>
						)}
					</InspectorFocusProvider>
				</ViewportChipContext.Provider>
			</div>
		</div>
	);
}
