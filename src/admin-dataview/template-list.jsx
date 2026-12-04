/**
 * WordPress Dependencies
 */
import { __ } from '@wordpress/i18n';

/**
 * Internal Dependencies
 */
import getChartFields from './fields';

export function getTemplateDefaultVisibleFields() {
	return [
		'chartType',
		'researchTeams',
		'menuOrder',
		'excerpt',
		'author',
		'date',
		'status',
	];
}

/**
 * Chart fields minus the design slug, plus the template-only fields.
 *
 * @param {Array} fields Shell fields.
 * @return {Array} Fields for the template list.
 */
export function getTemplateFields(fields) {
	return [
		...getChartFields(fields).filter((field) => 'designSlug' !== field.id),
		{
			id: 'menuOrder',
			type: 'integer',
			label: __('Order', 'prc-chart-builder'),
			getValue: ({ item }) => item?.menuOrder ?? 0,
			enableSorting: true,
		},
		{
			id: 'excerpt',
			label: __('Description', 'prc-chart-builder'),
			getValue: ({ item }) => item?.excerpt || '',
			readOnly: true,
			enableSorting: false,
		},
	];
}

/**
 * Drop View. Templates have no public page.
 *
 * @param {Array} actions Shell actions.
 * @return {Array} Actions for the template list.
 */
export function getTemplateActions(actions) {
	return actions.filter((action) => 'view' !== action.id);
}

/**
 * Map the Order column sort to the WP_Query menu_order key.
 *
 * @param {Object} args REST query args.
 * @param {Object} view DataViews view.
 * @return {Object} Mapped args.
 */
export function mapTemplateRestQuery(args, view) {
	if ('menuOrder' !== view?.sort?.field) {
		return args;
	}
	return { ...args, orderby: 'menu_order' };
}
