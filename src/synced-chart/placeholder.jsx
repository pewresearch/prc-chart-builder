/**
 * WordPress Dependencies
 */
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { createBlock } from '@wordpress/blocks';
import {
	store as blockEditorStore,
	useBlockEditContext,
} from '@wordpress/block-editor';
import { Button } from '@wordpress/components';
import { useDispatch } from '@wordpress/data';
import { store as coreStore } from '@wordpress/core-data';
import { store as noticesStore } from '@wordpress/notices';
import { SyncedEntityPlaceholder } from '@prc/components';

/**
 * Internal Dependencies
 */
import ChartPicker from './chart-picker';
import { createAndOpenChartDraft } from './create-chart-draft';

/**
 * Empty synced chart. Search for an existing chart, or create a draft and
 * open that draft's editor in a new tab.
 *
 * @param {Object}   props
 * @param {Function} props.setAttributes
 * @param {boolean}  props.isNew
 * @param {boolean}  props.isResolving
 */
export default function Placeholder(props) {
	const { setAttributes, isNew, isResolving } = props;
	const [status, setStatus] = useState('idle');
	const [selectedWorkspaceId, setSelectedWorkspaceId] = useState(0);
	const { clientId, isSelected } = useBlockEditContext();
	const { replaceBlocks } = useDispatch(blockEditorStore);
	const { saveEntityRecord } = useDispatch(coreStore);
	const { createSuccessNotice, createErrorNotice } =
		useDispatch(noticesStore);
	const isCreating = status === 'creating';

	function handleSelectMultiple(ids) {
		if (!ids || ids.length === 0) {
			return;
		}
		if (ids.length === 1) {
			setAttributes({ ref: ids[0] });
			return;
		}
		replaceBlocks(
			clientId,
			ids.map((ref) =>
				createBlock('prc-chart-builder/synced-chart', { ref })
			)
		);
	}

	function handleCreateChart() {
		if (isCreating) {
			return;
		}
		setStatus('creating');
		createAndOpenChartDraft({
			saveEntityRecord,
			setAttributes,
			notices: { createSuccessNotice, createErrorNotice },
			workspaceId: selectedWorkspaceId,
		}).catch(() => {
			setStatus('idle');
		});
	}

	let createButtonText = __('Create New Chart', 'prc-chart-builder');
	if (isCreating) {
		createButtonText = __('Creating chart…', 'prc-chart-builder');
	} else if (selectedWorkspaceId > 0) {
		createButtonText = __(
			'Create New Chart in Workspace',
			'prc-chart-builder'
		);
	}

	return (
		<SyncedEntityPlaceholder
			setAttributes={setAttributes}
			isNew={isNew}
			isResolving={isResolving}
			disableCreation
			label={__('Synced Chart', 'prc-chart-builder')}
			instructions={__(
				'Search for an existing chart or create a new one.',
				'prc-chart-builder'
			)}
			icon="chart-area"
			loadingLabel={__('Loading Chart…', 'prc-chart-builder')}
			createButtonLabel={__('Create New Chart', 'prc-chart-builder')}
			renderSearch={() => (
				<>
					<ChartPicker
						setAttributes={setAttributes}
						onSelectMultiple={handleSelectMultiple}
						onWorkspaceChange={setSelectedWorkspaceId}
						focusOnMount={isSelected}
					/>
					<div style={{ marginTop: '1em' }}>
						<Button
							variant="primary"
							__next40pxDefaultSize
							isBusy={isCreating}
							disabled={isCreating}
							onClick={handleCreateChart}
						>
							{createButtonText}
						</Button>
					</div>
				</>
			)}
		/>
	);
}
