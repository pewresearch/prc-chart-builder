/**
 * External Dependencies
 */

/**
 * WordPress Dependencies
 */
import { useState } from '@wordpress/element';
import apiFetch from '@wordpress/api-fetch';
import { __ } from '@wordpress/i18n';
import {
	PluginBlockSettingsMenuItem,
	store as editorStore,
} from '@wordpress/editor';
import { useSelect, useDispatch } from '@wordpress/data';
import { symbol as icon } from '@wordpress/icons';
import { createBlock, serialize } from '@wordpress/blocks';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { store as noticeStore } from '@wordpress/notices';

const allowedBlocks = ['prc-chart-builder/controller'];

export default function ConvertToSyncedChartBlockSettingMenuItem() {
	const [processing, setProcessing] = useState(false);

	const { replaceBlock } = useDispatch(blockEditorStore);
	const { createSuccessNotice, createErrorNotice } = useDispatch(noticeStore);

	const { selectedBlock, allow = false } = useSelect((select) => {
		const { getSelectedBlock, getBlockRootClientId, getBlockName } =
			select(blockEditorStore);
		const { getCurrentPostType } = select(editorStore);
		const selectedRootClientId = getBlockRootClientId(
			getSelectedBlock()?.clientId
		);
		const rootBlockName = getBlockName(selectedRootClientId);
		const postType = getCurrentPostType();
		// Check if we are in the block editor and if the post type is chart...
		return {
			selectedBlock: getSelectedBlock(),
			allow:
				rootBlockName !== 'prc-chart-builder/synced-chart' &&
				postType !== 'chart',
		};
	}, []);

	const convertToSyncedChart = () => {
		if (processing) {
			return;
		}
		const clientId = selectedBlock?.clientId;
		const attributes = selectedBlock?.attributes;
		const innerBlocks = selectedBlock?.innerBlocks;
		if (clientId && attributes) {
			// Conversion moves the controller into a new chart post; drop the
			// article's origin so the chart does not look like a cross-post
			// paste and regenerate its Chart ID on first open.
			const syncedAttributes = { ...attributes };
			delete syncedAttributes.idOriginPostId;
			const newChartControllerBlock = createBlock(
				'prc-chart-builder/controller',
				syncedAttributes,
				innerBlocks
			);
			const newTitle = newChartControllerBlock.innerBlocks.find(
				(block) => block.name === 'prc-chart-builder/chart'
			)?.attributes?.metaTitle;
			const newChartContent = serialize(newChartControllerBlock);

			apiFetch({
				path: '/wp/v2/chart',
				method: 'POST',
				data: {
					title: newTitle,
					content: newChartContent,
					status: 'publish',
				},
			})
				.then((chart) => {
					if (chart.id) {
						const chartId = parseInt(chart.id);
						const newChartBlock = createBlock(
							'prc-chart-builder/synced-chart',
							{
								ref: chartId,
							},
							[]
						);
						replaceBlock(clientId, newChartBlock);
						createSuccessNotice(
							__(
								'Chart created successfully!',
								'prc-chart-builder'
							),
							{
								type: 'default',
							}
						);
					}
				})
				.catch((error) => {
					if (error) {
						createErrorNotice(
							__(
								'Chart could not be created, please try again.',
								'prc-chart-builder'
							),
							{
								type: 'default',
							}
						);
					}
				})
				.finally(() => {
					setProcessing(false);
				});
		}
	};

	if (!allow) {
		return null;
	}

	return (
		<PluginBlockSettingsMenuItem
			allowedBlocks={allowedBlocks}
			icon={icon}
			label={__('Create synced chart', 'prc-chart-builder')}
			onClick={() => {
				convertToSyncedChart();
			}}
		/>
	);
}
