/**
 * Chart-type wildcard tab — mounts the same type-gated inspector panels
 * used in the full chart sidebar.
 */
import { __experimentalVStack as VStack } from '@wordpress/components';

import BarControls from '../../chart/edit/bar-controls';
import BeeSwarmControls from '../../chart/edit/bee-swarm-controls';
import DiffColumnControls from '../../chart/edit/diff-column-controls';
import DivergingBarControls from '../../chart/edit/diverging-bar-control';
import DotPlotControls from '../../chart/edit/dot-plot-controls';
import LineControls from '../../chart/edit/line-controls';
import MapControls from '../../chart/edit/map-controls';
import NetValueControls from '../../chart/edit/net-value-controls';
import NodeControls from '../../chart/edit/node-controls';
import PieControls from '../../chart/edit/pie-controls';
import PlotBandControls from '../../chart/edit/plot-band-controls';
import RegressionControls from '../../chart/edit/regression-controls';
import SankeyControls from '../../chart/edit/sankey-controls';
import MarimekkoControls from '../../chart/edit/marimekko-controls';
import SmallMultiplesControls from '../../chart/edit/small-multiples-controls';
import TreemapControls from '../../chart/edit/treemap-controls';
import WaffleControls from '../../chart/edit/waffle-controls';
import HemicycleControls from '../../chart/edit/hemicycle-controls';
import HeatMapTableControls from '../../chart/edit/heat-map-table-controls';
import {
	BAR_CHART_TYPES,
	LINE_CHART_TYPES,
	NODE_CHART_TYPES,
	REGRESSION_CHART_TYPES,
	SUPPLEMENTAL_COLUMN_CHART_TYPES,
	chartTypeMatches,
	effectiveChartTypeForControls,
} from '../../chart/utils/chart-types';

const CLIENT_ID = 'prc-chart-modal-configure-type';

/**
 * Panel id of the first control this tab mounts. Matches the render order below.
 *
 * @param {Object}  panels
 * @param {boolean} panels.isSmallMultiples
 * @param {string}  [panels.chartFamily]
 * @param {string}  [panels.chartType]
 * @param {string}  [panels.effectiveType]
 * @param {boolean} panels.showBarControls
 * @param {boolean} panels.showLineControls
 * @param {boolean} panels.showPieControls
 * @param {boolean} panels.showNodeControls
 * @return {string|null} Focused-panel id, or null when the tab has no panels.
 */
function getFirstChartTypePanelId({
	isSmallMultiples,
	chartFamily,
	chartType,
	effectiveType,
	showBarControls,
	showLineControls,
	showPieControls,
	showNodeControls,
}) {
	if (isSmallMultiples) {
		return 'smallMultiples';
	}
	if (chartFamily === 'map') {
		return 'map';
	}
	if (chartType === 'marimekko') {
		return 'marimekko';
	}
	if (showBarControls) {
		return 'bar';
	}
	if (chartType === 'diverging-bar') {
		return 'divergingBar';
	}
	if (showLineControls) {
		return 'line';
	}
	if (chartType === 'dot-plot') {
		return 'dotPlot';
	}
	if (chartType === 'bee-swarm') {
		return 'beeSwarm';
	}
	if (showPieControls) {
		return 'pie';
	}
	if (chartType === 'treemap') {
		return 'treemap';
	}
	if (
		chartType === 'waffle' ||
		(isSmallMultiples && effectiveType === 'waffle')
	) {
		return 'waffle';
	}
	if (chartType === 'hemicycle') {
		return 'hemicycle';
	}
	if (chartType === 'heat-map-table') {
		return 'heatMapTable';
	}
	if (chartType === 'sankey') {
		return 'sankey';
	}
	if (showNodeControls) {
		return 'nodes';
	}
	if (REGRESSION_CHART_TYPES.includes(chartType)) {
		return 'regression';
	}
	return null;
}

/**
 * @param {Object}   props
 * @param {Object}   props.chartAttributes
 * @param {Function} props.setAttributes
 */
export default function ChartTypeTab({ chartAttributes, setAttributes }) {
	const layout = chartAttributes.layout || {};
	const io = chartAttributes.io || {};
	const diffColumn = chartAttributes.diffColumn || {};
	const netValues = chartAttributes.netValues || {};
	const { type: chartType } = layout;
	const { chartFamily } = io;
	const isSmallMultiples = chartType === 'small-multiples';
	const effectiveType = effectiveChartTypeForControls(chartAttributes);

	const showLineControls = chartTypeMatches(
		chartAttributes,
		LINE_CHART_TYPES
	);
	const showBarControls =
		(chartTypeMatches(chartAttributes, BAR_CHART_TYPES) &&
			chartType !== 'diverging-bar') ||
		chartType === 'marimekko';
	const showPieControls = chartTypeMatches(chartAttributes, ['pie']);
	const showNodeControls =
		NODE_CHART_TYPES.includes(chartType) || showLineControls;

	const controlProps = {
		attributes: chartAttributes,
		setAttributes,
		clientId: CLIENT_ID,
		curated: true,
	};
	const firstPanelId = getFirstChartTypePanelId({
		isSmallMultiples,
		chartFamily,
		chartType,
		effectiveType,
		showBarControls,
		showLineControls,
		showPieControls,
		showNodeControls,
	});
	const opensFirst = (panelId) => firstPanelId === panelId;

	return (
		<VStack spacing={2} className="prc-chart-modal__configure-tab-panel">
			{isSmallMultiples && (
				<SmallMultiplesControls
					{...controlProps}
					initialOpen={opensFirst('smallMultiples')}
				/>
			)}
			{chartFamily === 'map' && (
				<MapControls
					{...controlProps}
					initialOpen={opensFirst('map')}
				/>
			)}
			{chartType === 'marimekko' && (
				<MarimekkoControls
					{...controlProps}
					initialOpen={opensFirst('marimekko')}
				/>
			)}
			{showBarControls && (
				<BarControls
					{...controlProps}
					initialOpen={opensFirst('bar')}
				/>
			)}
			{chartType === 'diverging-bar' && (
				<DivergingBarControls
					{...controlProps}
					initialOpen={opensFirst('divergingBar')}
				/>
			)}
			{showLineControls && (
				<>
					<LineControls
						{...controlProps}
						initialOpen={opensFirst('line')}
					/>
					<PlotBandControls
						{...controlProps}
						initialOpen={opensFirst('plotBands')}
					/>
				</>
			)}
			{chartType === 'dot-plot' && (
				<DotPlotControls
					{...controlProps}
					initialOpen={opensFirst('dotPlot')}
				/>
			)}
			{chartType === 'bee-swarm' && (
				<BeeSwarmControls
					{...controlProps}
					initialOpen={opensFirst('beeSwarm')}
				/>
			)}
			{showPieControls && (
				<PieControls
					{...controlProps}
					initialOpen={opensFirst('pie')}
				/>
			)}
			{chartType === 'treemap' && (
				<TreemapControls
					{...controlProps}
					initialOpen={opensFirst('treemap')}
				/>
			)}
			{(chartType === 'waffle' ||
				(isSmallMultiples && effectiveType === 'waffle')) && (
				<WaffleControls
					{...controlProps}
					initialOpen={opensFirst('waffle')}
				/>
			)}
			{chartType === 'hemicycle' && (
				<HemicycleControls
					{...controlProps}
					initialOpen={opensFirst('hemicycle')}
				/>
			)}
			{chartType === 'heat-map-table' && (
				<HeatMapTableControls
					{...controlProps}
					initialOpen={opensFirst('heatMapTable')}
				/>
			)}
			{chartType === 'sankey' && (
				<SankeyControls
					{...controlProps}
					initialOpen={opensFirst('sankey')}
				/>
			)}
			{showNodeControls && (
				<NodeControls
					{...controlProps}
					chartType={isSmallMultiples ? effectiveType : chartType}
					initialOpen={opensFirst('nodes')}
				/>
			)}
			{REGRESSION_CHART_TYPES.includes(chartType) && (
				<RegressionControls
					{...controlProps}
					initialOpen={opensFirst('regression')}
				/>
			)}
			{SUPPLEMENTAL_COLUMN_CHART_TYPES.includes(chartType) &&
				diffColumn.active && <DiffColumnControls {...controlProps} />}
			{SUPPLEMENTAL_COLUMN_CHART_TYPES.includes(chartType) &&
				netValues.active && <NetValueControls {...controlProps} />}
		</VStack>
	);
}
