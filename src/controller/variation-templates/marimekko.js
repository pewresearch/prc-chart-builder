import { mergeWithDefaults } from './helpers';

const row = (...values) => ({
	cells: values.map((content, index) => ({
		content: String(content),
		tag: index === 0 ? 'th' : 'td',
	})),
});

const head = (...labels) => [
	{ cells: labels.map((content) => ({ content, tag: 'th' })) },
];

const marimekkoTemplate = [
	[
		'prc-block/table',
		{
			isScrollOnPc: true,
			isScrollOnMobile: true,
			sticky: 'first-column',
			className: 'chart-builder-data-table',
			fontSize: 'small',
			fontFamily: 'sans-serif',
			head: head(
				'x',
				'Share of adults',
				'Favorable',
				'Unfavorable',
				'No opinion'
			),
			body: [
				row('Ages 18-29', 21, 62, 31, 7),
				row('Ages 30-49', 33, 55, 38, 7),
				row('Ages 50-64', 25, 47, 46, 7),
				row('Ages 65+', 21, 41, 52, 7),
			],
		},
	],
	[
		'prc-chart-builder/chart',
		mergeWithDefaults({
			_version: 'v2',
			lock: {
				move: true,
				remove: true,
			},
			layout: {
				type: 'marimekko',
				orientation: 'vertical',
				width: 640,
				height: 420,
				padding: {
					top: 40,
					bottom: 30,
					left: 10,
					right: 10,
				},
			},
			metadata: {
				active: true,
				title: 'Marimekko Chart',
				subtitle:
					'Column width shows share of adults; segment height shows share of each group',
				source: 'Source: Add source note here',
				note: 'Note: Add note about the chart',
				tag: '',
			},
			independentAxis: {
				active: true,
			},
			dependentAxis: {
				active: false,
				tickUnit: '%',
				tickUnitPosition: 'end',
			},
			tooltip: {
				active: true,
				headerValue: 'independentValue',
				format: '{{row}}, {{column}}: {{value}}',
			},
			labels: {
				active: true,
				color: 'contrast',
				labelPositionDX: 0,
				labelPositionDY: 0,
			},
			legend: {
				active: true,
				markerStyle: 'rect',
			},
			marimekko: {
				widthKey: 'Share of adults',
				stackMode: 'percent',
				columnGap: 2,
				segmentGap: 2,
			},
			dataRender: {
				categories: ['Favorable', 'Unfavorable', 'No opinion'],
				sortOrder: 'none',
			},
			io: {
				isConvertedChart: false,
				chartFamily: 'chart',
				colorValue: 'general',
			},
		}),
	],
];

export default marimekkoTemplate;
