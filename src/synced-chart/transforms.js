/**
 * WordPress Dependencies
 */
import apiFetch from '@wordpress/api-fetch';
import { createBlock, getBlockType } from '@wordpress/blocks';
import { dispatch, select } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { store as editorStore } from '@wordpress/editor';
import { addQueryArgs, isURL } from '@wordpress/url';

const BLOCK_NAME = 'prc-chart-builder/synced-chart';
const STORY_ITEM = 'prc-block/story-item';
const CHART_PATH = /\/chart\/[^/]+/;

/**
 * Whether the text is a chart permalink on this site's domain.
 *
 * @param {string} text Pasted text.
 * @return {boolean} True for a chart URL.
 */
export function isChartUrl(text) {
	if (!isURL(text)) {
		return false;
	}
	const url = new URL(text);
	return (
		url.origin === window.location.origin && CHART_PATH.test(url.pathname)
	);
}

/**
 * Resolve a chart URL to a chart post ID on this site.
 *
 * @param {string} url Chart URL.
 * @return {Promise<number|null>} Chart ID, or null when the URL is not a chart here.
 */
export async function resolveChartRef(url) {
	const [match] = await apiFetch({
		path: addQueryArgs('/prc-api/v3/components/wp-entity-search/', {
			entity_type: 'postType',
			entity_sub_type: ['chart'],
			entity_status: ['publish', 'draft', 'future'],
			search: url,
		}),
	});
	const ref = parseInt(match?.entityId, 10);
	return 'chart' === match?.entitySubType && ref > 0 ? ref : null;
}

/**
 * What the paste made before this transform existed: a Story Item, or the
 * URL as a paragraph when Story Item is not registered.
 *
 * @param {string} url Pasted URL.
 * @return {Object} Block.
 */
function createFallbackBlock(url) {
	return getBlockType(STORY_ITEM)
		? createBlock(STORY_ITEM, { url })
		: createBlock('core/paragraph', { content: url });
}

const transforms = {
	from: [
		{
			type: 'raw',
			isMatch: (node) =>
				'P' === node.nodeName && isChartUrl(node.textContent.trim()),
			// Raw transforms must return a block synchronously. Insert the
			// block now and set `ref` once the URL resolves.
			transform: (node) => {
				const url = node.textContent.trim();
				const block = createBlock(BLOCK_NAME);
				const lockName = `prc-synced-chart-resolve-${block.clientId}`;
				const {
					updateBlockAttributes,
					replaceBlocks,
					__unstableMarkNextChangeAsNotPersistent,
				} = dispatch(blockEditorStore);
				const editorDispatch = dispatch(editorStore);
				editorDispatch?.lockPostSaving?.(lockName);
				editorDispatch?.lockPostAutosaving?.(lockName);
				resolveChartRef(url)
					.catch(() => null)
					.then((ref) => {
						const currentBlock = select(blockEditorStore).getBlock(
							block.clientId
						);
						if (
							!currentBlock ||
							currentBlock.name !== BLOCK_NAME ||
							currentBlock.attributes?.ref
						) {
							return;
						}
						__unstableMarkNextChangeAsNotPersistent();
						if (ref) {
							updateBlockAttributes(block.clientId, { ref });
						} else {
							replaceBlocks(
								block.clientId,
								createFallbackBlock(url)
							);
						}
					})
					.finally(() => {
						editorDispatch?.unlockPostSaving?.(lockName);
						editorDispatch?.unlockPostAutosaving?.(lockName);
					});
				return block;
			},
			// Run before the Story Item URL transform (priority 0).
			priority: -1,
		},
	],
};

export default transforms;
