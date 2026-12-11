/**
 * Field module: JS parts of the Charts list fields that `Chart_List` declares in PHP.
 */
import { Icon } from '@wordpress/components';
import { chartBar, globe, image, trendingUp } from '@wordpress/icons';

const CHART_TYPE_ICON_MAP = {
	area: trendingUp,
	bar: chartBar,
	column: chartBar,
	'diverging-bar': chartBar,
	'diverging-column': chartBar,
	'dot-plot': trendingUp,
	'exploded-bar': chartBar,
	freeform: image,
	line: trendingUp,
	'map-usa': globe,
	'map-usa-block': globe,
	'map-usa-county': globe,
	'map-usa-hex': globe,
	'map-world': globe,
	'map-world-orthographic': globe,
	marimekko: chartBar,
	pie: chartBar,
	sankey: trendingUp,
	scatter: trendingUp,
	'bee-swarm': trendingUp,
	'stacked-area': trendingUp,
	'stacked-bar': chartBar,
	'stacked-column': chartBar,
	treemap: image,
	waffle: chartBar,
	hemicycle: chartBar,
	'heat-map-table': chartBar,
};

function ChartPreviewField({ item }) {
	const url = item?.featuredImage || '';
	const chartType = item?.chartType || '';
	const iconDescriptor = CHART_TYPE_ICON_MAP[chartType] || chartBar;

	if (url) {
		return (
			<img
				className="prc-wp-admin-dataview__featured-image"
				src={url}
				alt=""
				loading="lazy"
				decoding="async"
			/>
		);
	}

	return (
		<div
			className="prc-wp-admin-dataview__featured-image prc-wp-admin-dataview__featured-image--empty"
			style={{
				display: 'flex',
				alignItems: 'center',
				justifyContent: 'center',
				minHeight: '80px',
				background: '#f0f0f0',
			}}
			aria-hidden="true"
		>
			<Icon icon={iconDescriptor} size={32} style={{ fill: '#757575' }} />
		</div>
	);
}

export default {
	featuredImage: {
		render: ({ item }) => <ChartPreviewField item={item} />,
	},
};
