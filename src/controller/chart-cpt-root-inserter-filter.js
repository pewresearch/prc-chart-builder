/**
 * WordPress Dependencies
 */
import { select } from '@wordpress/data';
import { store as editorStore } from '@wordpress/editor';
import { addFilter } from '@wordpress/hooks';

/**
 * Internal Dependencies
 */
import { canInsertBlockOnChartPost } from './chart-cpt-root-inserter';

/**
 * On a chart post, the root canvas may only receive Chart Builder blocks
 * (the Controller) and core/block. Other post types are left alone.
 * Freeform inners stay insertable inside the Controller because they have
 * a root client id.
 */
addFilter(
	'blockEditor.__unstableCanInsertBlockType',
	'prc-chart-builder/chart-cpt-root-blocks',
	(canInsert, blockType, rootClientId) => {
		let postType;
		try {
			postType = select(editorStore).getCurrentPostType();
		} catch (e) {
			return canInsert;
		}
		return canInsertBlockOnChartPost({
			canInsert,
			blockName: blockType?.name,
			rootClientId,
			postType,
		});
	}
);
