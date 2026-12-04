/**
 * WordPress Dependencies
 */
import apiFetch from '@wordpress/api-fetch';
import {
	Button,
	CheckboxControl,
	Modal,
	TextareaControl,
	TextControl,
	ToggleControl,
} from '@wordpress/components';
import { useSelect, useDispatch } from '@wordpress/data';
import { store as blockEditorStore } from '@wordpress/block-editor';
import { serialize } from '@wordpress/blocks';
import { store as editorStore, PluginMoreMenuItem } from '@wordpress/editor';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { copy } from '@wordpress/icons';
import { store as noticesStore } from '@wordpress/notices';

/**
 * Internal Dependencies
 */
import { prepareTemplateBlock } from './build-template-block';
import {
	buildTemplatePayload,
	canSubmitTemplate,
} from './build-template-payload';
import { CHART_POST_TYPE, CHART_TEMPLATE_POST_TYPE } from '../chart-post-types';

const CONTROLLER_BLOCK = 'prc-chart-builder/controller';
const RESEARCH_TEAMS_PATH =
	'/wp/v2/research-teams?per_page=100&orderby=name&order=asc&_fields=id,name';

function canManageTemplates() {
	return true === window?.prcChartBuilderLibrary?.templates?.canManage;
}

function useResearchTeams() {
	const [teams, setTeams] = useState([]);

	useEffect(() => {
		let isCurrent = true;
		apiFetch({ path: RESEARCH_TEAMS_PATH })
			.then((result) => {
				if (isCurrent && Array.isArray(result)) {
					setTeams(result);
				}
			})
			.catch(() => {
				if (isCurrent) {
					setTeams([]);
				}
			});
		return () => {
			isCurrent = false;
		};
	}, []);

	return teams;
}

function SaveAsTemplateModal({ controllerBlock, sourcePostId, onClose }) {
	const { createSuccessNotice, createErrorNotice } =
		useDispatch(noticesStore);
	const sourceTeamIds = useSelect(
		(select) =>
			select(editorStore).getEditedPostAttribute('research-teams') || [],
		[]
	);
	const teams = useResearchTeams();
	const [title, setTitle] = useState('');
	const [excerpt, setExcerpt] = useState('');
	const [publish, setPublish] = useState(true);
	const [teamIds, setTeamIds] = useState(sourceTeamIds);
	const [isSaving, setIsSaving] = useState(false);

	const content = serialize([prepareTemplateBlock(controllerBlock)]);
	const canSubmit = canSubmitTemplate({ title, content }) && !isSaving;

	const toggleTeam = (teamId, isChecked) =>
		setTeamIds((current) =>
			isChecked
				? [...current, teamId]
				: current.filter((id) => id !== teamId)
		);

	const save = async () => {
		setIsSaving(true);
		try {
			const template = await apiFetch({
				path: '/wp/v2/chart-templates',
				method: 'POST',
				data: buildTemplatePayload({
					title,
					excerpt,
					content,
					publish,
					researchTeamIds: teamIds,
					sourcePostId,
				}),
			});
			createSuccessNotice(
				publish
					? __('Chart template saved.', 'prc-chart-builder')
					: __(
							'Chart template saved as a draft.',
							'prc-chart-builder'
						),
				{
					type: 'snackbar',
					actions: [
						{
							label: __('Edit template', 'prc-chart-builder'),
							url: `post.php?post=${template.id}&action=edit`,
						},
					],
				}
			);
			onClose();
		} catch (error) {
			createErrorNotice(
				error?.message ||
					__(
						'Could not save the chart template.',
						'prc-chart-builder'
					),
				{ type: 'snackbar' }
			);
			setIsSaving(false);
		}
	};

	return (
		<Modal
			title={__('Save as chart template', 'prc-chart-builder')}
			onRequestClose={onClose}
			size="medium"
		>
			<TextControl
				__next40pxDefaultSize
				__nextHasNoMarginBottom
				label={__('Template name', 'prc-chart-builder')}
				help={__(
					'Name the starting point, not the chart. For example, "Diverging bar, 4-point Likert with net".',
					'prc-chart-builder'
				)}
				value={title}
				onChange={setTitle}
			/>
			<TextareaControl
				__nextHasNoMarginBottom
				label={__('Description', 'prc-chart-builder')}
				value={excerpt}
				onChange={setExcerpt}
			/>
			{teams.length > 0 && (
				<fieldset>
					<legend>
						{__(
							'Research areas (none means general)',
							'prc-chart-builder'
						)}
					</legend>
					{teams.map((team) => (
						<CheckboxControl
							__nextHasNoMarginBottom
							key={team.id}
							label={team.name}
							checked={teamIds.includes(team.id)}
							onChange={(isChecked) =>
								toggleTeam(team.id, isChecked)
							}
						/>
					))}
				</fieldset>
			)}
			<ToggleControl
				__nextHasNoMarginBottom
				label={__(
					'Publish to the template picker',
					'prc-chart-builder'
				)}
				help={
					publish
						? __(
								'Authors can pick this template right away.',
								'prc-chart-builder'
							)
						: __(
								'Saved as a draft. Only template managers see it.',
								'prc-chart-builder'
							)
				}
				checked={publish}
				onChange={setPublish}
			/>
			<div className="prc-chart-save-as-template__actions">
				<Button
					__next40pxDefaultSize
					variant="tertiary"
					onClick={onClose}
				>
					{__('Cancel', 'prc-chart-builder')}
				</Button>
				<Button
					__next40pxDefaultSize
					variant="primary"
					onClick={save}
					disabled={!canSubmit}
					isBusy={isSaving}
					accessibleWhenDisabled
				>
					{__('Save template', 'prc-chart-builder')}
				</Button>
			</div>
		</Modal>
	);
}

/**
 * More menu item and modal that copy the open chart into a chart template.
 *
 * @return {import('react').ReactNode} The menu item, or null when the user cannot manage templates.
 */
export default function SaveAsChartTemplate() {
	const [isOpen, setIsOpen] = useState(false);
	const { postType, sourcePostId, controllerBlock } = useSelect((select) => {
		const editor = select(editorStore);
		return {
			postType: editor.getCurrentPostType(),
			sourcePostId: editor.getCurrentPostId(),
			controllerBlock: select(blockEditorStore)
				.getBlocks()
				.find((block) => CONTROLLER_BLOCK === block.name),
		};
	}, []);

	if (
		!canManageTemplates() ||
		![CHART_POST_TYPE, CHART_TEMPLATE_POST_TYPE].includes(postType) ||
		!controllerBlock
	) {
		return null;
	}

	return (
		<>
			<PluginMoreMenuItem icon={copy} onClick={() => setIsOpen(true)}>
				{__('Save as chart template…', 'prc-chart-builder')}
			</PluginMoreMenuItem>
			{isOpen && (
				<SaveAsTemplateModal
					controllerBlock={controllerBlock}
					sourcePostId={
						CHART_POST_TYPE === postType ? sourcePostId : 0
					}
					onClose={() => setIsOpen(false)}
				/>
			)}
		</>
	);
}
