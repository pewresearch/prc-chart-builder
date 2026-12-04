/**
 * Export outputs on the chart block's io attribute. The server rebuilds
 * these for every template, so a copy would point at another chart's files.
 * Keep in step with PNG_Export::IO_HASH_EXCLUDED_KEYS.
 */
const IO_EXPORT_KEYS = [
	'pngUrl',
	'pngId',
	'pngGeneratedAt',
	'pngAttributesHash',
	'svgUrl',
	'svgId',
	'svgGeneratedAt',
	'svgAttributesHash',
	'staticImageUrl',
	'staticImageId',
	'staticImageInnerHTML',
];

const CONTROLLER_BLOCK = 'prc-chart-builder/controller';

function stripExportOutputs(attributes) {
	if (!attributes?.io || typeof attributes.io !== 'object') {
		return attributes;
	}
	const io = { ...attributes.io };
	IO_EXPORT_KEYS.forEach((key) => delete io[key]);
	return { ...attributes, io };
}

function prepareBlock(block) {
	const rest = { ...stripExportOutputs(block.attributes) };
	delete rest.idOriginPostId;

	const attributes =
		CONTROLLER_BLOCK === block.name
			? { ...rest, lock: { move: true, remove: true } }
			: rest;

	return {
		name: block.name,
		isValid: true,
		attributes,
		innerBlocks: (block.innerBlocks ?? []).map(prepareBlock),
	};
}

/**
 * Copy a Controller block tree into the shape a chart template stores.
 *
 * Removes the origin post ID, so the new post mints its own Chart ID on first
 * open. Removes export outputs. Locks the Controller. The source is not changed.
 *
 * @param {Object} controllerBlock Controller block from the block editor store.
 * @return {Object} Block tree ready for `serialize()`.
 */
export function prepareTemplateBlock(controllerBlock) {
	return prepareBlock(controllerBlock);
}
