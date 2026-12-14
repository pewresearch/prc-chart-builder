/**
 * WordPress Dependencies
 */
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToggleGroupControl as ToggleGroupControl,
	// eslint-disable-next-line @wordpress/no-unsafe-wp-apis
	__experimentalToggleGroupControlOption as ToggleGroupControlOption,
} from '@wordpress/components';

/**
 * Internal Dependencies
 */
import ChartSearch from './chart-search';
import WorkspaceChartList from './workspace-chart-list';

const MODE_WORKSPACE = 'workspace';
const MODE_ALL = 'all';

/**
 * Chart picker with a Workspace mode when the publish workflows plugin is active.
 *
 * @param {Object}   props
 * @param {Function} props.setAttributes
 * @param {number}   [props.entityId]
 * @param {Function} [props.onSelect]
 * @param {Function} [props.onSelectMultiple]
 * @param {Function} [props.onWorkspaceChange]
 * @param {boolean}  [props.focusOnMount]
 */
export default function ChartPicker({
	setAttributes,
	entityId,
	onSelect,
	onSelectMultiple,
	onWorkspaceChange,
	focusOnMount = false,
}) {
	const workspacesAvailable = Boolean(
		window.prcChartBuilderWorkspaces?.available
	);
	const [mode, setMode] = useState(MODE_ALL);

	function handleModeChange(nextMode) {
		setMode(nextMode);
		if (nextMode !== MODE_WORKSPACE) {
			onWorkspaceChange?.(0);
		}
	}

	if (!workspacesAvailable) {
		return (
			<ChartSearch
				setAttributes={setAttributes}
				entityId={entityId}
				onSelect={onSelect}
				focusOnMount={focusOnMount}
			/>
		);
	}

	return (
		<>
			<ToggleGroupControl
				label={__('Find chart in', 'prc-chart-builder')}
				hideLabelFromVision
				value={mode}
				isBlock
				onChange={handleModeChange}
				__nextHasNoMarginBottom
				__next40pxDefaultSize
			>
				<ToggleGroupControlOption
					value={MODE_ALL}
					label={__('All charts', 'prc-chart-builder')}
				/>
				<ToggleGroupControlOption
					value={MODE_WORKSPACE}
					label={__('Workspace', 'prc-chart-builder')}
				/>
			</ToggleGroupControl>
			<div style={{ marginTop: '1em' }}>
				{mode === MODE_WORKSPACE ? (
					<WorkspaceChartList
						setAttributes={setAttributes}
						onSelect={onSelect}
						onSelectMultiple={onSelectMultiple}
						onWorkspaceChange={onWorkspaceChange}
					/>
				) : (
					<ChartSearch
						setAttributes={setAttributes}
						entityId={entityId}
						onSelect={onSelect}
						focusOnMount={focusOnMount}
					/>
				)}
			</div>
		</>
	);
}
