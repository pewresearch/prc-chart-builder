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
