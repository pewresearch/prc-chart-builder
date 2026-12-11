/**
 * WordPress Dependencies
 */
import { addFilter } from '@wordpress/hooks';
import { __ } from '@wordpress/i18n';

/**
 * Internal Dependencies
 */
import {
	getTemplateActions,
	getTemplateDefaultVisibleFields,
	mapTemplateRestQuery,
} from './template-list';
import './style.scss';

const DEFAULT_VISIBLE_FIELDS = [
	'chartType',
	'designSlug',
	'researchTeams',
	'author',
	'date',
	'status',
];

function isChartList() {
	return 'chart' === window?.prcWpAdminDataview?.postType;
}

function isTemplateList() {
	return 'chart_template' === window?.prcWpAdminDataview?.postType;
}

addFilter(
	'prcWpAdminDataview.defaultVisibleFields',
	'prc-chart-builder/default-fields',
	(fields) => {
		if (isChartList()) {
			return DEFAULT_VISIBLE_FIELDS;
		}
		return isTemplateList() ? getTemplateDefaultVisibleFields() : fields;
	}
);

addFilter(
	'prcWpAdminDataview.pageDescription',
	'prc-chart-builder/page-description',
	(description) => {
		if (isChartList()) {
			return __('Browse and manage charts.', 'prc-chart-builder');
		}
		return isTemplateList()
			? __(
					'Starting points for the Chart Builder wizard. Publish a template to show it in Step 1. Open a template to capture its preview in Step 4.',
					'prc-chart-builder'
				)
			: description;
	}
);

addFilter(
	'prcWpAdminDataview.actions',
	'prc-chart-builder/actions',
	(actions) => (isTemplateList() ? getTemplateActions(actions) : actions)
);

addFilter(
	'prcWpAdminDataview.restQuery',
	'prc-chart-builder/rest-query',
	(args, { view }) =>
		isTemplateList() ? mapTemplateRestQuery(args, view) : args
);
