/* eslint-disable import/no-extraneous-dependencies */
/* eslint-disable max-lines */
/* eslint-disable react-hooks/rules-of-hooks */
/* eslint-disable max-lines-per-function */
/**
 * WordPress Dependencies
 */
import { Notice } from '@wordpress/components';
import { useSelect } from '@wordpress/data';
import { __ } from '@wordpress/i18n';
import {
	useBlockProps,
	useInnerBlocksProps,
	store as blockEditorStore,
} from '@wordpress/block-editor';
import { store as editorStore } from '@wordpress/editor';

/**
 * External Dependencies
 */
import {
	ChartBuilderWrapper,
	ChartBuilderTextWrapper,
} from '@prc/charting-library';
// eslint-disable-next-line
import { memo, useCallback, useEffect, useMemo, useState, useRef } from 'react';

/**
 * Internal Dependencies
 */
import { formatCellContentTyped } from '../utils/helpers';
import { mergeCustomLabelData } from '../utils/merge-custom-label-data';
import { mergeCustomTooltipData } from '../utils/merge-custom-tooltip-data';
import ChartControls from './chart-controls';
import getConfig from '../utils/get-config';
import CopyPasteStylesHandler from './copy-paste-styles-handler';
import { TitleSubtitle, Footer } from './meta-text-fields';
import { createWpEditorFunctions } from './wp-editor-functions';
import { AlignmentOverlay } from './alignment-overlay';
import { DrawingOverlay } from './drawing-overlay';
import { DrawingLayer } from './drawing-layer';
import { DrawingSelectionLayer } from './drawing-selection-layer';
// import { createImageAnnotation } from './image-annotation'; // Canvas "Add image" hidden.
import {
	anchorAnnotationToPanel,
	anchorDrawingToPanel,
	anchorItemsToPanels,
	hasOverlaysNeedingPanelAnchor,
} from './utils/panel-anchor';
import { useViewportAttributes } from './hooks/use-viewport-attributes';
import { useSyncChartTitleToPostTitle } from './hooks/use-sync-chart-title-to-post-title';
import { useSeriesRemapDetection } from './hooks/use-series-remap-detection';
import { viewportKeyedMapUpdate } from '../utils/viewport-keyed-map';
import { getSeriesValueKeys } from '../utils/series-value-keys';
import { previewSeriesAttributes } from '../utils/series-preview';
import { ChartElementPopover, ELEMENT_TYPES } from './popover';
import { getSmallMultiplesPanelKeys } from './popover/utils';
import {
	InspectorFocusProvider,
	useInspectorFocus,
} from './hooks/inspector-focus-context';
import { useWizardChartActions } from '../../shared/wizard-chrome/wizard-chart-actions-context';
import {
	BAR_CHART_TYPES,
	LINE_CHART_TYPES,
	NODE_CHART_TYPES,
	MAP_CHART_TYPES,
	effectiveChartTypeForControls,
} from '../utils/chart-types';
import {
	createAnnotationActions,
	createAnnotationClipboard,
	shouldHandleAnnotationClipboardKeydown,
} from './annotation-clipboard';
import { stripAncestorDraggable } from './utils/strip-ancestor-draggable';

// Static map for non-shape element types → inspector panel ID
const ELEMENT_TYPE_TO_PANEL = {
	[ELEMENT_TYPES.LABEL]: 'labels',
	[ELEMENT_TYPES.NET_VALUE_LABEL]: 'netValues',
	[ELEMENT_TYPES.SEGMENT]: 'line',
	[ELEMENT_TYPES.REGRESSION]: 'regression',
	[ELEMENT_TYPES.ANNOTATION]: 'annotations',
	[ELEMENT_TYPES.PLOT_BAND_LABEL]: 'plotBands',
	[ELEMENT_TYPES.LEGEND]: 'legend',
	[ELEMENT_TYPES.LEGEND_ITEM]: 'legend',
	[ELEMENT_TYPES.PANEL_TITLE]: 'smallMultiples',
	[ELEMENT_TYPES.ERROR_BAR]: 'dotPlot',
	[ELEMENT_TYPES.DIFF_COLUMN_HEADER]: 'diffColumn',
	[ELEMENT_TYPES.DIFF_COLUMN_LABEL]: 'diffColumn',
};

const EMPTY_OBJECT = Object.freeze({});

// Canvas add-button style. Unused while the canvas add buttons are hidden.
// const CANVAS_ADD_BUTTON_STYLE = {
// 	padding: '4px 8px',
// 	borderRadius: '4px',
// 	color: 'var(--wp--preset--color--sky-blue-spectrum-primary)',
// 	border: '1px solid var(--wp--preset--color--sky-blue-spectrum-primary)',
// 	cursor: 'pointer',
// 	fontFamily: 'var(--wp--preset--font-family--sans-serif)',
// };

const getCellContent = (cell) => {
	return (
		cell.content?.originalContent ||
		cell.content?.originalHTML ||
		cell.content?.text ||
		cell.content
	);
};

/**
 * Memoized wrapper for ChartBuilderWrapper to prevent re-renders during drag.
 * This ensures that alignment state updates don't break drag interactions.
 */
const MemoizedChartBuilder = memo(
	({ className, config, data, wpEditorFunctions, animationPreview }) => (
		<ChartBuilderWrapper
			className={className}
			config={config}
			data={data}
			wpEditorFunctions={wpEditorFunctions}
			animationPreview={animationPreview}
		/>
	)
);

function EditInner({
	attributes: attrs,
	setAttributes,
	toggleSelection,
	clientId,
	isSelected,
	context,
}) {
	const {
		focusPanels,
		setSelectedAnnotationIndex,
		setSelectedPlotBandIndex,
	} = useInspectorFocus();
	const wizardChartActions = useWizardChartActions();
	const { id, io, metadata, dataRender, drawings = [] } = attrs;

	useSyncChartTitleToPostTitle(metadata?.title);

	const { chartData, isStaticChart, isFreeformChart, preserveStringKeys } =
		io;
	const { groupBreaksActive, groupBreaksCategory, mapScale } =
		dataRender || {};

	// Use the controller id to create a unique id for the chart.
	const controllerId = context['prc-chart-builder/id'];

	// Viewport-aware attribute management
	const { deviceType, getCurrentValue, updateAttributeForDevice } =
		useViewportAttributes(attrs, setAttributes);

	// Get viewport-aware layout dimensions
	const width = getCurrentValue('layout', 'width');
	const overflowX = getCurrentValue('layout', 'overflowX');
	const height = getCurrentValue('layout', 'height');

	// Get viewport-aware label customizations
	const customPositions = getCurrentValue('labels', 'customPositions');
	const customLabels = getCurrentValue('labels', 'customLabels');
	const customVisibility = getCurrentValue('labels', 'customVisibility');
	const customStyles = getCurrentValue('labels', 'customStyles');

	// Determine group breaks category for key matching
	const activeGroupBreaksCategory =
		groupBreaksActive && groupBreaksCategory ? groupBreaksCategory : null;

	// Memoized chartData with all label customizations merged in
	// This merges labels.custom* attributes into chartData as __label* hidden attributes
	const chartDataWithLabelCustomizations = useMemo(
		() =>
			mergeCustomLabelData(
				chartData,
				{
					customPositions,
					customLabels,
					customVisibility,
					customStyles,
				},
				activeGroupBreaksCategory
			),
		[
			chartData,
			customPositions,
			customLabels,
			customVisibility,
			customStyles,
			activeGroupBreaksCategory,
		]
	);

	// Enrich chart data with __errorBars from column mappings (dot-plot only)
	const isDotPlot = attrs?.layout?.type === 'dot-plot';
	// getCurrentValue merges viewport overrides into a fresh object on every
	// call, so hold one identity per attribute change for the memo below.
	const errorBarsAttr = useMemo(
		() => getCurrentValue('errorBars') || {},
		[getCurrentValue]
	);
	const chartDataWithCustomizations = useMemo(() => {
		const source = chartDataWithLabelCustomizations || chartData;
		if (!isDotPlot || !errorBarsAttr.enabled || !source) return source;

		const errorBarsDefaultStyles = errorBarsAttr.defaultStyles || {};
		const mappingEntries = Object.entries(errorBarsAttr.categories || {});
		if (mappingEntries.length === 0) return source;

		return source.map((row) => {
			const bars = {};
			for (const [catKey, mapping] of mappingEntries) {
				if (mapping.lowColumn && mapping.highColumn) {
					const low = parseFloat(row[mapping.lowColumn]);
					const high = parseFloat(row[mapping.highColumn]);
					if (!isNaN(low) && !isNaN(high)) {
						bars[catKey] = {
							min: low,
							max: high,
							...errorBarsDefaultStyles,
							...(mapping.styles || {}),
						};
					}
				}
			}
			return Object.keys(bars).length > 0
				? { ...row, __errorBars: bars }
				: row;
		});
	}, [chartDataWithLabelCustomizations, chartData, isDotPlot, errorBarsAttr]);

	// Merge customTooltips (top-level block attribute) as a final pass so it
	// sees rows with any upstream label/errorBar customizations already applied.
	const customTooltips = useMemo(
		() => attrs.customTooltips || EMPTY_OBJECT,
		[attrs.customTooltips]
	);
	const chartDataWithAllCustomizations = useMemo(
		() =>
			mergeCustomTooltipData(
				chartDataWithCustomizations,
				customTooltips,
				activeGroupBreaksCategory
			),
		[chartDataWithCustomizations, customTooltips, activeGroupBreaksCategory]
	);

	// State for chart element customization popover (labels, shapes, etc.)
	const [selectedElement, setSelectedElement] = useState(null);

	const annotationClipboardRef = useRef(createAnnotationClipboard());
	const getAnnotationItemsRef = useRef();
	const setAnnotationItemsRef = useRef();
	const setSelectedElementRef = useRef(setSelectedElement);
	const setSelectedAnnotationIndexRef = useRef(setSelectedAnnotationIndex);

	getAnnotationItemsRef.current = () =>
		getCurrentValue('annotations', 'items') || [];
	setAnnotationItemsRef.current = (items) =>
		updateAttributeForDevice('annotations', { items });
	setSelectedElementRef.current = setSelectedElement;
	setSelectedAnnotationIndexRef.current = setSelectedAnnotationIndex;

	const annotationActions = useMemo(
		() =>
			createAnnotationActions({
				getItems: () => getAnnotationItemsRef.current(),
				setItems: (items) => setAnnotationItemsRef.current(items),
				clipboard: annotationClipboardRef.current,
				onFocusClone: (focus) => {
					if (!focus) {
						return;
					}
					setSelectedAnnotationIndexRef.current?.(
						focus.expandedDrawerIndex
					);
					setSelectedElementRef.current((current) => ({
						...(current || {}),
						elementType: ELEMENT_TYPES.ANNOTATION,
						annotationId: focus.selectedAnnotationId,
					}));
				},
			}),
		[]
	);

	// Track if we've already initialized the chart ID to prevent loops
	// in nested entity contexts (synced chart in tabs)
	const hasInitializedChartId = useRef(false);

	// Set chart ID based on controller ID (v2: nested in io.id)
	// Uses a ref guard to prevent repeated updates during entity re-parsing
	useEffect(() => {
		// Skip if already initialized
		if (hasInitializedChartId.current) {
			return;
		}

		if (controllerId) {
			const expectedChartId = `${controllerId}-chart`;
			// Only update if different to avoid unnecessary renders
			if (id !== expectedChartId) {
				hasInitializedChartId.current = true;
				setAttributes({
					id: expectedChartId,
				});
			} else {
				// ID already matches expected, mark as initialized
				hasInitializedChartId.current = true;
			}
		}
	}, [controllerId, id, setAttributes]);

	// Get table data from the chart's own parent controller's innerBlocks.
	// Each chart block is always bound to its nearest non-freeform controller.
	// Table data is never inherited from ancestor controllers or external context.
	const {
		tableData,
		columnMeta,
		tableIsValid,
		tableValidationSchema,
		tableValidationMessage,
		parentBlockId,
	} = useSelect(
		(select) => {
			const { getBlock, getBlockParentsByBlockName } =
				select(blockEditorStore);
			const { getCurrentPostId, getCurrentPostType } =
				select(editorStore);

			// Use getBlockParentsByBlockName to find controller parents
			// Returns array ordered from nearest to farthest ancestor
			const controllerParents = getBlockParentsByBlockName(
				clientId,
				'prc-chart-builder/controller'
			);

			// Find the first NON-freeform controller parent
			// Freeform charts are containers and should NEVER provide data to nested charts
			// A chart's data should always come from its own controller, not any freeform ancestor
			let parentControllerId = null;
			for (const parentId of controllerParents) {
				const controllerBlock = getBlock(parentId);
				// Skip freeform controllers - they don't provide data
				if (
					controllerBlock &&
					!controllerBlock.attributes?.isFreeform
				) {
					parentControllerId = parentId;
					break;
				}
			}

			// Find the table block among the parent controller's children
			let tableAttributes = null;
			if (parentControllerId) {
				const controllerBlock = getBlock(parentControllerId);
				const innerBlocks = controllerBlock?.innerBlocks || [];

				const tableBlock = innerBlocks.find(
					(block) =>
						'core/table' === block.name ||
						'prc-block/table' === block.name
				);

				if (tableBlock) {
					const freshTableBlock = getBlock(tableBlock.clientId);
					tableAttributes = freshTableBlock?.attributes;
				}
			}

			const editorContextPostType = getCurrentPostType();

			let postId = null;
			if (context && context.refId) {
				postId = context.refId;
			} else if ('chart' === editorContextPostType) {
				postId = getCurrentPostId();
			}

			return {
				tableData: tableAttributes,
				columnMeta: tableAttributes?.columnMeta || [],
				tableIsValid: tableAttributes?.isValid ?? true,
				tableValidationSchema: tableAttributes?.validationSchema || '',
				tableValidationMessage:
					tableAttributes?.validationMessage || '',
				parentBlockId: parentControllerId || controllerId,
				refId: postId,
			};
		},
		[context, controllerId, clientId]
	);

	// Alignment state for visual guides during drag
	const [alignments, setAlignments] = useState({
		vertical: [],
		horizontal: [],
	});

	// Track drag state to disable tooltips during drag
	const [isDragging, setIsDragging] = useState(false);
	// Selected drawing (inspector list + in-chart click via DrawingsLayer)
	const [selectedDrawingId, setSelectedDrawingId] = useState(null);
	// Live panel geometry from SmallMultiples (for drawing selection handles)
	const [smDrawingGeometry, setSmDrawingGeometry] = useState(null);

	// Resolve which inspector panel(s) to open when a SHAPE element is clicked,
	// based on the current chart type.
	const resolveShapePanels = useCallback(
		(type) => {
			const effective =
				type === 'small-multiples'
					? effectiveChartTypeForControls(attrs)
					: type;
			if (BAR_CHART_TYPES.includes(effective)) return ['bar', 'colors'];
			if (LINE_CHART_TYPES.includes(effective)) return ['line', 'colors'];
			if (NODE_CHART_TYPES.includes(effective))
				return ['nodes', 'colors'];
			if (effective === 'pie') return ['pie', 'colors'];
			if (type === 'treemap') return ['treemap', 'colors'];
			if (type === 'sankey') return ['sankey', 'colors'];
			if (MAP_CHART_TYPES.includes(type)) return ['map', 'colors'];
			return ['colors'];
		},
		[attrs]
	);

	// Handle element click for customization popover (labels, shapes, segments, annotations, tick labels, etc.)
	// Also focuses the matching inspector sidebar panel(s).
	const handleElementClick = useCallback(
		({
			elementType,
			dataPoint,
			startPoint,
			endPoint,
			category,
			defaultLabel,
			defaultColor,
			anchorEl,
			groupValue = null,
			annotationId = null,
			plotBandIndex = null,
			axisKey = null,
			tickValue = null,
			panelKey = null,
			categoryValue = null,
		}) => {
			// Determine which panel(s) to focus based on element type and chart type
			let panelIds;
			if (elementType === ELEMENT_TYPES.SHAPE) {
				panelIds = resolveShapePanels(attrs?.layout?.type || 'bar');
			} else if (elementType === ELEMENT_TYPES.LINE) {
				// Line/area clicks only focus the inspector — no popover
				panelIds = ['line', 'colors'];
				if (panelIds.length) {
					focusPanels(panelIds);
				}
				return;
			} else if (elementType === ELEMENT_TYPES.TICK_LABEL) {
				panelIds = [
					axisKey === 'dependent'
						? 'dependentAxis'
						: 'independentAxis',
				];
			} else {
				const panelId = ELEMENT_TYPE_TO_PANEL[elementType];
				panelIds = panelId ? [panelId] : [];
			}

			setSelectedElement({
				elementType,
				dataPoint,
				startPoint,
				endPoint,
				category,
				defaultLabel,
				defaultColor,
				anchorEl,
				groupValue,
				annotationId,
				plotBandIndex,
				axisKey,
				tickValue,
				panelKey,
				categoryValue,
			});

			if (panelIds.length) {
				focusPanels(panelIds);
			}
		},
		[attrs?.layout?.type, resolveShapePanels, focusPanels]
	);

	// Handle popover close
	const handlePopoverClose = () => {
		setSelectedElement(null);
	};

	useEffect(() => {
		if (
			selectedElement?.elementType === ELEMENT_TYPES.ANNOTATION &&
			selectedElement.annotationId !== undefined &&
			selectedElement.annotationId !== null
		) {
			setSelectedAnnotationIndex?.(
				parseInt(selectedElement.annotationId, 10)
			);
			setSelectedPlotBandIndex?.(null);
			return;
		}
		if (
			selectedElement?.elementType === ELEMENT_TYPES.PLOT_BAND_LABEL &&
			selectedElement.plotBandIndex !== undefined &&
			selectedElement.plotBandIndex !== null
		) {
			setSelectedPlotBandIndex?.(
				parseInt(selectedElement.plotBandIndex, 10)
			);
			setSelectedAnnotationIndex?.(null);
			return;
		}
		setSelectedAnnotationIndex?.(null);
		setSelectedPlotBandIndex?.(null);
	}, [selectedElement, setSelectedAnnotationIndex, setSelectedPlotBandIndex]);

	useEffect(() => {
		const onKeyDown = (event) => {
			const isAnnotationSelected =
				selectedElement?.elementType === ELEMENT_TYPES.ANNOTATION;
			if (
				!shouldHandleAnnotationClipboardKeydown(event, {
					isAnnotationSelected,
				})
			) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
			const index = parseInt(selectedElement.annotationId, 10);
			if (event.key.toLowerCase() === 'c') {
				annotationActions.copySelected(index);
				return;
			}
			annotationActions.paste();
		};
		document.addEventListener('keydown', onKeyDown, true);
		return () => document.removeEventListener('keydown', onKeyDown, true);
	}, [selectedElement, annotationActions]);

	// Handle label customization updates from popover
	const handleLabelCustomizationUpdate = (updates) => {
		// Merge updates into the labels attribute viewport-aware
		if (updates.customPositions !== undefined) {
			updateAttributeForDevice('labels', {
				customPositions: updates.customPositions,
			});
		}
		if (updates.customLabels !== undefined) {
			updateAttributeForDevice('labels', {
				customLabels: updates.customLabels,
			});
		}
		if (updates.customVisibility !== undefined) {
			updateAttributeForDevice('labels', {
				customVisibility: updates.customVisibility,
			});
		}
		if (updates.customStyles !== undefined) {
			updateAttributeForDevice('labels', {
				customStyles: updates.customStyles,
			});
		}
	};

	// Handle shape customization updates from popover
	const handleShapeCustomizationUpdate = (updates) => {
		// Merge updates into the shapes attribute viewport-aware
		if (updates.customStyles !== undefined) {
			updateAttributeForDevice('shapes', {
				customStyles: updates.customStyles,
			});
		}
	};

	// Handle error bar customization updates from popover
	const handleErrorBarCustomizationUpdate = (updates) => {
		if (updates.customStyles !== undefined) {
			updateAttributeForDevice('errorBars', {
				customStyles: updates.customStyles,
			});
		}
	};

	// Handle segment customization updates from popover
	const handleSegmentCustomizationUpdate = (updates) => {
		// Merge updates into the shapes.segmentStyles attribute viewport-aware
		if (updates.segmentStyles !== undefined) {
			updateAttributeForDevice('shapes', {
				segmentStyles: updates.segmentStyles,
			});
		}
	};

	// Handle annotation customization updates from popover
	const handleAnnotationCustomizationUpdate = (annotationId, updates) => {
		const index = parseInt(annotationId, 10);
		const currentItems = getCurrentValue('annotations', 'items') || [];
		if (index < 0 || index >= currentItems.length) return;
		const updated = currentItems.map((item, i) =>
			i === index ? { ...item, ...updates } : item
		);
		updateAttributeForDevice('annotations', { items: updated });
	};

	// New annotations land centered in the chart. The user drags them into
	// position, then clicks to open the popover.
	const appendCanvasAnnotation = (item) => {
		const currentItems = getCurrentValue('annotations', 'items') || [];
		let newAnnotation = item;
		if (attrs?.layout?.type === 'small-multiples' && smDrawingGeometry) {
			newAnnotation = anchorAnnotationToPanel(
				newAnnotation,
				smDrawingGeometry,
				'panel-inner',
				{ useDesignGeometry: true }
			);
		}
		// Single update so `active` is not clobbered by a stale second write.
		updateAttributeForDevice('annotations', {
			active: true,
			items: [...currentItems, newAnnotation],
		});
	};

	const getCanvasCenter = () => {
		const layout = getCurrentValue('layout') || {};
		return {
			x: (layout.width || 640) / 2,
			y: (layout.height || 400) / 2,
		};
	};

	const handleAddAnnotation = () => {
		appendCanvasAnnotation({
			...getCanvasCenter(),
			text: 'New annotation',
			fontSize: 12,
			fontWeight: 'normal',
			fontStyle: 'normal',
			fontFamily: "'franklin-gothic-urw', Verdana, Geneva, sans-serif",
			fill: 'light-dark(#000000, #f0f0f0)',
			textAnchor: 'middle',
			verticalAnchor: 'middle',
			rotation: 0,
			link: '',
			backgroundColor: 'transparent',
			padding: 0,
			borderRadius: 0,
			opacity: 1,
			maxWidth: 200,
			positioningContext: 'chart',
		});
	};

	// Canvas "Add image" is hidden for now. Restore with the buttons.
	// const handleAddImageAnnotation = () => {
	// 	appendCanvasAnnotation(createImageAnnotation(getCanvasCenter()));
	// };

	const handleAddAnnotationRef = useRef(handleAddAnnotation);
	handleAddAnnotationRef.current = handleAddAnnotation;

	useEffect(() => {
		if (!wizardChartActions) {
			return undefined;
		}
		wizardChartActions.registerAddAnnotation(() =>
			handleAddAnnotationRef.current()
		);
		return () => {
			wizardChartActions.unregisterAddAnnotation();
		};
	}, [wizardChartActions]);

	// Handle regression line customization updates from popover.
	// Merges groupBreakStyles overrides into the regression attribute.
	const handleRegressionCustomizationUpdate = (updates) => {
		const currentRegression = getCurrentValue('regression') || {};
		updateAttributeForDevice('regression', {
			...currentRegression,
			...updates,
		});
	};

	// customLegendLabels is a keyed map: updateAttributeForDevice would merge
	// via spread and keep deleted keys.
	const handleLegendItemCustomizationUpdate = (updates) => {
		if (updates.customLegendLabels !== undefined) {
			setAttributes(
				viewportKeyedMapUpdate(
					attrs,
					deviceType,
					'customLegendLabels',
					updates.customLegendLabels
				)
			);
		}
	};

	const handleLegendCustomizationUpdate = (updates) => {
		updateAttributeForDevice('legend', updates);
	};

	const handlePanelTitleCustomizationUpdate = (updates) => {
		if (updates.customPanelTitles !== undefined) {
			setAttributes(
				viewportKeyedMapUpdate(
					attrs,
					deviceType,
					'customPanelTitles',
					updates.customPanelTitles
				)
			);
		}
	};

	// Handle per-element tooltip customization updates from popover.
	// customTooltips is a flat top-level object attribute (not viewport-aware —
	// tooltip content is the same across viewports), so we use setAttributes
	// directly to allow deletions to propagate (spread-merge would mask them).
	const handleTooltipCustomizationUpdate = (updates) => {
		if (updates.customTooltips !== undefined) {
			setAttributes({ customTooltips: updates.customTooltips });
		}
	};

	// Handle tick label customization updates from popover
	const handleTickLabelCustomizationUpdate = (updates) => {
		const current = getCurrentValue('customTickLabels') || {
			independent: {},
			dependent: {},
		};
		const next = {
			independent:
				updates.independent !== undefined
					? updates.independent
					: current.independent,
			dependent:
				updates.dependent !== undefined
					? updates.dependent
					: current.dependent,
		};
		updateAttributeForDevice('customTickLabels', next);
	};

	// Handle diff column header customization updates from popover
	const handleDiffColumnHeaderCustomizationUpdate = (updates) => {
		const current = getCurrentValue('diffColumn') || {};
		updateAttributeForDevice('diffColumn', {
			...current,
			...updates,
			style: {
				...(current.style || {}),
				...(updates.style || {}),
			},
		});
	};

	// Handle per-cell diff column customization updates from popover
	const handleDiffColumnLabelCustomizationUpdate = (updates) => {
		if (updates.customLabels === undefined) {
			return;
		}
		const current = getCurrentValue('diffColumn') || {};
		updateAttributeForDevice('diffColumn', {
			...current,
			customLabels: updates.customLabels,
		});
	};

	const handlePlotBandLabelUpdate = (plotBandIndex, updates) => {
		const index = parseInt(plotBandIndex, 10);
		const currentBands = getCurrentValue('plotBands', 'bands') || [];
		if (index < 0 || index >= currentBands.length) {
			return;
		}
		const updated = currentBands.map((band, i) => {
			if (i !== index) {
				return band;
			}
			const nextLabelStyle = {
				...(band.style?.label || {}),
				...(updates.style?.label || {}),
			};
			Object.keys(nextLabelStyle).forEach((key) => {
				if (nextLabelStyle[key] === undefined) {
					delete nextLabelStyle[key];
				}
			});
			return {
				...band,
				...updates,
				style: {
					...band.style,
					...(updates.style || {}),
					label: nextLabelStyle,
				},
			};
		});
		updateAttributeForDevice('plotBands', { bands: updated });
	};

	const handlePlotBandDelete = (plotBandIndex) => {
		const index = parseInt(plotBandIndex, 10);
		const currentBands = getCurrentValue('plotBands', 'bands') || [];
		updateAttributeForDevice('plotBands', {
			bands: currentBands.filter((_, i) => i !== index),
		});
		handlePopoverClose();
	};

	// Handle annotation delete from popover
	const handleAnnotationDelete = (annotationId) => {
		const index = parseInt(annotationId, 10);
		const currentItems = getCurrentValue('annotations', 'items') || [];
		const updated = currentItems.filter((_, i) => i !== index);
		updateAttributeForDevice('annotations', { items: updated });
		handlePopoverClose();
	};

	const getPopoverDeleteHandler = () => {
		if (selectedElement?.elementType === ELEMENT_TYPES.ANNOTATION) {
			return () => handleAnnotationDelete(selectedElement.annotationId);
		}
		if (selectedElement?.elementType === ELEMENT_TYPES.PLOT_BAND_LABEL) {
			return () => handlePlotBandDelete(selectedElement.plotBandIndex);
		}
		return undefined;
	};

	// Get the appropriate update handler based on element type
	const getCustomizationUpdateHandler = (elementType, element) => {
		if (elementType === ELEMENT_TYPES.SHAPE) {
			return handleShapeCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.ERROR_BAR) {
			return handleErrorBarCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.SEGMENT) {
			return handleSegmentCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.REGRESSION) {
			return handleRegressionCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.ANNOTATION) {
			const annotationId = element?.annotationId;
			if (annotationId !== undefined && annotationId !== null) {
				return (updates) =>
					handleAnnotationCustomizationUpdate(annotationId, updates);
			}
		}
		if (elementType === ELEMENT_TYPES.PLOT_BAND_LABEL) {
			const plotBandIndex = element?.plotBandIndex;
			if (plotBandIndex !== undefined && plotBandIndex !== null) {
				return (updates) =>
					handlePlotBandLabelUpdate(plotBandIndex, updates);
			}
		}
		if (elementType === ELEMENT_TYPES.TICK_LABEL) {
			return handleTickLabelCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.LEGEND) {
			return handleLegendCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.LEGEND_ITEM) {
			return handleLegendItemCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.PANEL_TITLE) {
			return handlePanelTitleCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.DIFF_COLUMN_HEADER) {
			return handleDiffColumnHeaderCustomizationUpdate;
		}
		if (elementType === ELEMENT_TYPES.DIFF_COLUMN_LABEL) {
			return handleDiffColumnLabelCustomizationUpdate;
		}
		return handleLabelCustomizationUpdate;
	};

	// Get the appropriate customizations based on element type
	const getCustomizationsForElement = (elementType) => {
		if (elementType === ELEMENT_TYPES.SHAPE) {
			const shapeCustomStyles =
				getCurrentValue('shapes', 'customStyles') || {};
			return {
				customStyles: shapeCustomStyles,
			};
		}
		if (elementType === ELEMENT_TYPES.ERROR_BAR) {
			return {
				customStyles:
					getCurrentValue('errorBars', 'customStyles') || {},
			};
		}
		if (elementType === ELEMENT_TYPES.SEGMENT) {
			const segmentStyles =
				getCurrentValue('shapes', 'segmentStyles') || {};
			return {
				segmentStyles,
			};
		}
		if (elementType === ELEMENT_TYPES.REGRESSION) {
			return getCurrentValue('regression') || {};
		}
		if (elementType === ELEMENT_TYPES.TICK_LABEL) {
			return (
				getCurrentValue('customTickLabels') || {
					independent: {},
					dependent: {},
				}
			);
		}
		if (elementType === ELEMENT_TYPES.LEGEND) {
			return getCurrentValue('legend') || {};
		}
		if (elementType === ELEMENT_TYPES.LEGEND_ITEM) {
			return getCurrentValue('customLegendLabels') || {};
		}
		if (elementType === ELEMENT_TYPES.PANEL_TITLE) {
			return getCurrentValue('customPanelTitles') || {};
		}
		if (elementType === ELEMENT_TYPES.DIFF_COLUMN_HEADER) {
			return getCurrentValue('diffColumn') || {};
		}
		if (elementType === ELEMENT_TYPES.DIFF_COLUMN_LABEL) {
			return getCurrentValue('diffColumn')?.customLabels || {};
		}
		return {
			customPositions: customPositions || {},
			customLabels: customLabels || {},
			customVisibility: customVisibility || {},
			customStyles: customStyles || {},
		};
	};

	// WIP Editor functions for chart interactions
	const editorClickEvent = () => {
		// Editor click handler for chart interactions
	};
	// Resolve chart type from layout attributes for editor-function configuration
	const chartType = attrs?.layout?.type || 'bar';

	const selectedAnnotationId =
		selectedElement?.elementType === ELEMENT_TYPES.ANNOTATION &&
		selectedElement.annotationId !== undefined &&
		selectedElement.annotationId !== null
			? String(selectedElement.annotationId)
			: null;

	// IMPORTANT: setAlignments and setIsDragging are NOT in dependencies to avoid recreating on every state change
	const wpEditorFunctions = useMemo(
		() =>
			createWpEditorFunctions({
				attrs,
				chartType,
				deviceType,
				getCurrentValue,
				updateAttributeForDevice,
				setAttributes,
				toggleSelection,
				setAlignments, // Pass alignment setter (stable reference)
				setIsDragging, // Pass drag state setter (stable reference)
				onElementClick: handleElementClick, // Pass callback for popover
				setSelectedDrawingId,
				selectedDrawingId,
				selectedAnnotationId,
				setSmDrawingGeometry,
			}),
		// eslint-disable-next-line react-hooks/exhaustive-deps -- handleElementClick is recreated every render; see exclusions below.
		[
			attrs,
			chartType,
			deviceType,
			getCurrentValue,
			updateAttributeForDevice,
			setAttributes,
			toggleSelection,
			selectedDrawingId,
			selectedAnnotationId,
			handleElementClick,
		] // setAlignments, setIsDragging, setSelectedDrawingId intentionally excluded
	);

	const seriesPreview = useSelect(
		(select) =>
			select('prc-chart-builder/chart').getSeriesPreview(clientId),
		[clientId]
	);
	const config = useMemo(() => {
		const baseConfig = getConfig(
			previewSeriesAttributes(attrs, seriesPreview),
			clientId,
			editorClickEvent,
			deviceType
		);

		// set the parent class to the chart builder chart for the editor
		baseConfig.layout.parentClass = 'wp-block-prc-chart-builder-chart';

		// Add IDs to annotations
		if (baseConfig.annotations?.items) {
			baseConfig.annotations.items = baseConfig.annotations.items.map(
				(annotation, index) => ({
					...annotation,
					id: String(index),
				})
			);
		}

		// Disable tooltips during drag to prevent conflicts
		if (isDragging) {
			baseConfig.tooltip = {
				...baseConfig.tooltip,
				active: false,
			};
		}

		return baseConfig;
	}, [attrs, seriesPreview, clientId, deviceType, isDragging]);

	const headers = useMemo(
		() =>
			tableData
				? tableData.head[0].cells.map((c) => getCellContent(c))
				: [],
		[tableData]
	);

	const body = useMemo(() => (tableData ? tableData.body : []), [tableData]);

	const diffColumn = getCurrentValue('diffColumn') || {};

	const memoizedChartData = useMemo(() => {
		const keysToPreserve = [
			...(Array.isArray(preserveStringKeys) ? preserveStringKeys : []),
			...(diffColumn.active && diffColumn.category
				? [diffColumn.category]
				: []),
		];
		return body.map((row) =>
			row.cells.reduce((acc, cell, index) => {
				const key = 0 === index ? 'x' : headers[index];
				return {
					...acc,
					[key]: formatCellContentTyped(
						getCellContent(cell),
						key,
						columnMeta,
						index,
						mapScale,
						groupBreaksCategory,
						dataRender?.xScale,
						dataRender?.xFormat,
						keysToPreserve
					),
				};
			}, {})
		);
	}, [
		body,
		headers,
		columnMeta,
		mapScale,
		groupBreaksCategory,
		dataRender?.xScale,
		dataRender?.xFormat,
		preserveStringKeys,
		diffColumn.active,
		diffColumn.category,
	]);

	// Determine whether the sibling table has meaningful validation configured.
	// If it does but the table is invalid, we hold the last known-good chart data.
	const hasValidation =
		columnMeta.some((m) => m?.dataType && m.dataType !== 'auto') ||
		!!tableValidationSchema;
	const shouldSync = !hasValidation || tableIsValid;

	// Track if initial data sync has completed to prevent loops during entity initialization
	const hasCompletedInitialDataSync = useRef(false);

	useEffect(() => {
		if (!headers || headers.length === 0) {
			return;
		}
		if (!memoizedChartData || memoizedChartData.length === 0) {
			return;
		}
		if (!shouldSync) {
			return;
		}

		const [, ...rest] = headers;

		// Note: We no longer preserve __labelPositions from old chartData here.
		// Custom label positions are now managed via labels.customPositions
		// (viewport-aware) and merged into chart inputs at render time by the
		// custom-label-data merge (see build-chart-inputs / merge-custom-label-data).
		const newChartData = memoizedChartData;

		// Check if the data actually changed (deep comparison of data values)
		const dataChanged =
			!chartData ||
			chartData.length !== newChartData.length ||
			newChartData.some((newRow, index) => {
				const oldRow = chartData[index];
				if (!oldRow) return true;
				// Compare all keys
				return Object.keys(newRow).some((key) => {
					return newRow[key] !== oldRow[key];
				});
			});

		// Only update if data actually changed or if required metadata is missing
		if (!dataChanged && attrs.io?.availableCategories?.length > 0) {
			// Mark initial sync as complete even if no update needed
			hasCompletedInitialDataSync.current = true;
			return;
		}

		// Prevent rapid successive updates during entity initialization
		// by checking if we've already done the initial sync
		if (hasCompletedInitialDataSync.current && !dataChanged) {
			return;
		}

		hasCompletedInitialDataSync.current = true;

		setAttributes({
			io: {
				...(attrs.io || {}),
				availableCategories: rest,
				independentVariable: headers[0],
				chartData: newChartData,
			},
		});
		// Note: controllerId intentionally NOT in deps - it was causing loops
		// when controller ID changed during entity initialization.
		// This effect should only run when actual table data changes.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [headers, memoizedChartData, shouldSync, setAttributes]);

	const blockRootRef = useRef(null);

	const seriesKeys = useMemo(() => headers.slice(1), [headers]);
	const seriesValueKeys = useMemo(() => getSeriesValueKeys(attrs), [attrs]);
	useSeriesRemapDetection({
		clientId,
		keys: seriesKeys,
		valueKeys: seriesValueKeys,
		enabled: shouldSync && !isFreeformChart && !isStaticChart,
		attributes: attrs,
		setAttributes,
		rootRef: blockRootRef,
	});

	useEffect(() => {
		const root = blockRootRef.current;
		if (!root) {
			return undefined;
		}
		let restore = null;
		let pointerDownInside = false;
		const lockAncestors = (fromNode) => {
			restore?.();
			restore = stripAncestorDraggable(fromNode);
		};
		const onPointerDownCapture = (event) => {
			pointerDownInside = root.contains(event.target);
			if (pointerDownInside) {
				lockAncestors(event.target);
			}
		};
		// Gutenberg's Firefox hook restores `draggable` on document bubble.
		// Re-strip after that so native block drag cannot start.
		const onPointerDownBubble = () => {
			if (pointerDownInside) {
				lockAncestors(root);
			}
		};
		const onPointerUp = () => {
			pointerDownInside = false;
			restore?.();
			restore = null;
		};
		const onDragStart = (event) => {
			if (!pointerDownInside) {
				return;
			}
			event.preventDefault();
			event.stopPropagation();
		};
		root.addEventListener('pointerdown', onPointerDownCapture, true);
		document.addEventListener('pointerdown', onPointerDownBubble);
		document.addEventListener('pointerup', onPointerUp, true);
		document.addEventListener('pointercancel', onPointerUp, true);
		document.addEventListener('dragstart', onDragStart, true);
		return () => {
			root.removeEventListener('pointerdown', onPointerDownCapture, true);
			document.removeEventListener('pointerdown', onPointerDownBubble);
			document.removeEventListener('pointerup', onPointerUp, true);
			document.removeEventListener('pointercancel', onPointerUp, true);
			document.removeEventListener('dragstart', onDragStart, true);
			onPointerUp();
		};
	}, []);

	const blockProps = useBlockProps({
		className: 'active',
		ref: blockRootRef,
		draggable: false,
	});

	const innerBlocksProps = useInnerBlocksProps();

	// Drawing state
	const [isDrawingMode, setIsDrawingMode] = useState(false);
	const [drawingTool, setDrawingTool] = useState('pen');
	const [strokeColor, setStrokeColor] = useState('#000000');
	const [strokeWidth, setStrokeWidth] = useState(1);

	// Animation preview (PRC-17). `useAnimationConfig` forces `immediate: true`
	// in the editor so authors aren't fighting in-flight spring values while
	// dragging/clicking. Clicking "Preview animation" remounts the chart
	// subtree (bumping `previewKey` so every primitive re-runs its entrance)
	// and flips `isPreviewing` true, which threads into DataContext as
	// `animationPreview` and lifts that one source of suppression for a single
	// entrance. Restart-on-click: a fresh click bumps the key again. Auto-
	// clear: a timer flips `isPreviewing` back off once the entrance settles,
	// so subsequent edits stay instant.
	const [previewKey, setPreviewKey] = useState(0);
	const [isPreviewing, setIsPreviewing] = useState(false);
	const previewTimerRef = useRef(null);

	useEffect(
		() => () => {
			if (previewTimerRef.current) {
				clearTimeout(previewTimerRef.current);
			}
		},
		[]
	);

	const handlePreviewAnimation = () => {
		const animation = getCurrentValue('animation') || {};
		const duration =
			animation.initial?.duration ?? animation.duration ?? 400;
		const delay = animation.initial?.delay ?? animation.delay ?? 0;
		// Buffer past the spring's settle so we don't clear mid-flight.
		const clearAfter = delay + duration + 150;

		if (previewTimerRef.current) {
			clearTimeout(previewTimerRef.current);
		}
		setPreviewKey((key) => key + 1);
		setIsPreviewing(true);
		previewTimerRef.current = setTimeout(() => {
			setIsPreviewing(false);
			previewTimerRef.current = null;
		}, clearAfter);
	};

	function handleDrawingComplete(drawingData) {
		const nextDrawing =
			attrs?.layout?.type === 'small-multiples' && smDrawingGeometry
				? anchorDrawingToPanel(
						drawingData,
						smDrawingGeometry,
						'panel-inner',
						// Overlay uses live SM SVG size, so expand with live ratios.
						{ useDesignGeometry: false }
					)
				: drawingData;
		setAttributes({
			drawings: [...(drawings || []), nextDrawing],
		});
	}

	// Migrate legacy global-space overlays onto panel-inner once SM geometry is live.
	// Retries until every overlay is panel-anchored or geometry cannot resolve a panel.
	useEffect(() => {
		if (attrs?.layout?.type !== 'small-multiples' || !smDrawingGeometry) {
			return;
		}
		const annotationItems = attrs?.annotations?.items || [];
		if (!hasOverlaysNeedingPanelAnchor(drawings, annotationItems)) {
			return;
		}
		// Existing overlays were authored in layout space — convert via design grid.
		const drawingResult = anchorItemsToPanels(
			drawings || [],
			smDrawingGeometry,
			'drawing',
			{ useDesignGeometry: true }
		);
		const annotationResult = anchorItemsToPanels(
			annotationItems,
			smDrawingGeometry,
			'annotation',
			{ useDesignGeometry: true }
		);
		if (!drawingResult.changed && !annotationResult.changed) {
			return;
		}
		if (drawingResult.changed) {
			setAttributes({ drawings: drawingResult.items });
		}
		if (annotationResult.changed) {
			setAttributes({
				annotations: {
					...(attrs?.annotations || {}),
					items: annotationResult.items,
				},
			});
		}
	}, [
		attrs?.layout?.type,
		attrs?.annotations,
		smDrawingGeometry,
		drawings,
		setAttributes,
	]);

	function handleDrawingModeChange(mode) {
		setIsDrawingMode(mode);
	}

	function handleToolChange(tool) {
		setDrawingTool(tool);
	}

	return (
		<>
			<ChartControls
				attributes={attrs}
				setAttributes={setAttributes}
				parentBlock={parentBlockId}
				clientId={clientId}
				onPreviewAnimation={handlePreviewAnimation}
				isPreviewingAnimation={isPreviewing}
				isDrawingMode={isDrawingMode}
				drawingTool={drawingTool}
				onDrawingModeChange={handleDrawingModeChange}
				onToolChange={handleToolChange}
				strokeColor={strokeColor}
				strokeWidth={strokeWidth}
				onStrokeColorChange={setStrokeColor}
				onStrokeWidthChange={setStrokeWidth}
				selectedDrawingId={selectedDrawingId}
				onSelectedDrawingChange={setSelectedDrawingId}
				smDrawingGeometry={smDrawingGeometry}
			/>
			<CopyPasteStylesHandler
				attributes={attrs}
				setAttributes={setAttributes}
				isSelected={isSelected}
			/>
			{hasValidation && !tableIsValid && (
				<Notice status="warning" isDismissible={true}>
					<p style={{ margin: 0 }}>
						{__(
							'The source table has validation errors. The chart is showing the last valid data.',
							'prc-chart-builder'
						)}
					</p>
					{tableValidationMessage && (
						<p style={{ margin: '8px 0 0' }}>
							{tableValidationMessage}
						</p>
					)}
				</Notice>
			)}
			<div {...blockProps}>
				<figure
					style={{
						width: '100%',
						maxWidth: `${width}px`,
						marginLeft: 'auto',
						marginRight: 'auto',
					}}
				>
					<ChartBuilderTextWrapper
						active={config.metadata.active}
						width={width}
						horizontalRules={config.layout.horizontalRules}
					>
						{metadata.active && (
							<TitleSubtitle
								attributes={attrs}
								setAttributes={setAttributes}
							/>
						)}
						{(isStaticChart || isFreeformChart) &&
							(isFreeformChart &&
							(overflowX === 'scroll' ||
								overflowX === 'scroll-fixed-y-axis') ? (
								<div
									className="cb__overflow-scroll"
									style={{
										position: 'relative',
										overflowX: 'scroll',
										maxWidth: '100%',
										minWidth: 0,
										'--cb-layout-width': `${width}px`,
									}}
								>
									<div
										className="cb__chart cb__overflow-scroll__content"
										{...innerBlocksProps}
										style={{
											...innerBlocksProps.style,
											width,
											maxWidth: 'none',
										}}
									/>
								</div>
							) : (
								<div
									className="cb__chart"
									{...innerBlocksProps}
								/>
							))}
						{!isStaticChart &&
							!isFreeformChart &&
							memoizedChartData && (
								<div
									style={{ position: 'relative' }}
									role="presentation"
									onClick={(event) => {
										if (!selectedElement) return;
										// Close the popover when clicking the chart background,
										// but not when clicking a label, shape, or the popover itself.
										const isLabel = event.target.closest?.(
											'text, .cb__annotation-image, .cb__annotation-image-placeholder, .cb__annotation-image-resize-handle'
										);
										const isPopover =
											event.target.closest?.(
												'.components-popover'
											);
										if (!isLabel && !isPopover) {
											handlePopoverClose();
										}
									}}
								>
									<MemoizedChartBuilder
										key={previewKey}
										className="cb__chart"
										config={config}
										data={
											chartDataWithAllCustomizations ||
											chartDataWithCustomizations ||
											memoizedChartData
										}
										wpEditorFunctions={wpEditorFunctions}
										animationPreview={isPreviewing}
									/>
									{/* Chart Element Customization Popover (Labels, Shapes, Segments, Annotations, etc.) */}
									{selectedElement && (
										<ChartElementPopover
											anchorRef={selectedElement.anchorEl}
											elementType={
												selectedElement.elementType
											}
											chartType={chartType}
											legendVariation={
												getCurrentValue(
													'legend',
													'variation'
												) || 'grouped'
											}
											showDirectLayout={LINE_CHART_TYPES.includes(
												effectiveChartTypeForControls(
													attrs
												)
											)}
											dataPoint={
												selectedElement.dataPoint
											}
											startPoint={
												selectedElement.startPoint
											}
											endPoint={selectedElement.endPoint}
											category={selectedElement.category}
											defaultLabel={
												selectedElement.defaultLabel
											}
											defaultColor={
												selectedElement.defaultColor
											}
											groupValue={
												selectedElement.groupValue
											}
											currentCustomizations={getCustomizationsForElement(
												selectedElement.elementType
											)}
											annotationId={
												selectedElement.annotationId
											}
											axisKey={
												selectedElement.axisKey ?? null
											}
											tickValue={
												selectedElement.tickValue ??
												null
											}
											panelKey={
												selectedElement.panelKey ?? null
											}
											categoryValue={
												selectedElement.categoryValue ??
												null
											}
											annotation={
												selectedElement.elementType ===
													ELEMENT_TYPES.ANNOTATION &&
												selectedElement.annotationId !==
													undefined &&
												selectedElement.annotationId !==
													null
													? (() => {
															const items =
																getCurrentValue(
																	'annotations',
																	'items'
																) || [];
															const idx =
																parseInt(
																	selectedElement.annotationId,
																	10
																);
															return (
																items[idx] ??
																selectedElement.annotationSnapshot ??
																null
															);
														})()
													: undefined
											}
											plotBandIndex={
												selectedElement.plotBandIndex
											}
											plotBand={
												selectedElement.elementType ===
													ELEMENT_TYPES.PLOT_BAND_LABEL &&
												selectedElement.plotBandIndex !==
													undefined &&
												selectedElement.plotBandIndex !==
													null
													? (getCurrentValue(
															'plotBands',
															'bands'
														) || [])[
															parseInt(
																selectedElement.plotBandIndex,
																10
															)
														]
													: undefined
											}
											onUpdate={getCustomizationUpdateHandler(
												selectedElement.elementType,
												selectedElement
											)}
											currentTooltipCustomizations={{
												customTooltips:
													attrs?.customTooltips || {},
											}}
											onTooltipUpdate={
												handleTooltipCustomizationUpdate
											}
											onDelete={getPopoverDeleteHandler()}
											onDuplicate={
												selectedElement.elementType ===
												ELEMENT_TYPES.ANNOTATION
													? () =>
															annotationActions.duplicate(
																parseInt(
																	selectedElement.annotationId,
																	10
																)
															)
													: undefined
											}
											onClose={handlePopoverClose}
											panelKeys={
												chartType === 'small-multiples'
													? getSmallMultiplesPanelKeys(
															attrs
														)
													: []
											}
										/>
									)}
									{/* Small multiples: drawing visuals + drag-to-move live in DrawingsLayer.
									    Selection handles (resize, bend, breakpoints) use the overlay below. */}
									{chartType !== 'small-multiples' && (
										<DrawingLayer
											drawings={drawings}
											chartDimensions={{
												width,
												height,
												padding: config.layout.padding,
											}}
											chartWidth={width}
											chartHeight={height}
											layoutDimensions={{
												width: config.layout.width,
												height: config.layout.height,
												padding: config.layout.padding,
											}}
										/>
									)}
									{isSelected &&
										!isDrawingMode &&
										chartType !== 'small-multiples' && (
											<DrawingSelectionLayer
												drawings={drawings}
												chartDimensions={{
													width,
													height,
													padding:
														config.layout.padding,
												}}
												chartWidth={width}
												chartHeight={height}
												layoutDimensions={{
													width: config.layout.width,
													height: config.layout
														.height,
													padding:
														config.layout.padding,
												}}
												onDrawingsChange={(
													newDrawings
												) =>
													setAttributes({
														drawings: newDrawings,
													})
												}
												isDrawingMode={isDrawingMode}
												selectedDrawingId={
													selectedDrawingId
												}
												onSelectionChange={
													setSelectedDrawingId
												}
											/>
										)}
									<AlignmentOverlay
										alignments={alignments}
										chartDimensions={{
											width,
											height,
											padding: config.layout.padding,
										}}
									/>
									{isSelected && (
										<DrawingOverlay
											isActive={isDrawingMode}
											tool={drawingTool}
											onDrawingComplete={
												handleDrawingComplete
											}
											chartDimensions={{
												width:
													chartType ===
														'small-multiples' &&
													smDrawingGeometry?.chartWidth
														? smDrawingGeometry.chartWidth
														: width,
												height:
													chartType ===
														'small-multiples' &&
													smDrawingGeometry?.chartHeight
														? smDrawingGeometry.chartHeight
														: height,
												padding: config.layout.padding,
											}}
											chartWidth={
												chartType ===
													'small-multiples' &&
												smDrawingGeometry?.chartWidth
													? smDrawingGeometry.chartWidth
													: width
											}
											chartHeight={
												chartType ===
													'small-multiples' &&
												smDrawingGeometry?.chartHeight
													? smDrawingGeometry.chartHeight
													: height
											}
											strokeColor={strokeColor}
											strokeWidth={strokeWidth}
											layoutDimensions={{
												width: config.layout.width,
												height: config.layout.height,
												padding: config.layout.padding,
											}}
										/>
									)}
									{/* Canvas add buttons hidden for now. Restore this block to bring them back.
									{isSelected &&
										config.annotations?.active && (
											<div
												className="prc-chart-builder__canvas-annotation-actions"
												style={{
													position: 'absolute',
													right: '8px',
													zIndex: 10,
													display: 'flex',
													gap: '6px',
												}}
											>
												<button
													type="button"
													className="has-ui-white-background-color has-background has-small-label-font-size wp-element-button"
													onClick={
														handleAddAnnotation
													}
													style={
														CANVAS_ADD_BUTTON_STYLE
													}
												>
													+ Add annotation
												</button>
												<button
													type="button"
													className="has-ui-white-background-color has-background has-small-label-font-size wp-element-button"
													onClick={
														handleAddImageAnnotation
													}
													style={
														CANVAS_ADD_BUTTON_STYLE
													}
												>
													+ Add image
												</button>
											</div>
										)}
									*/}
								</div>
							)}
						{metadata.active && (
							<Footer
								attributes={attrs}
								setAttributes={setAttributes}
							/>
						)}
					</ChartBuilderTextWrapper>
				</figure>
			</div>
		</>
	);
}

export default function Edit(props) {
	return (
		<InspectorFocusProvider persist>
			<EditInner {...props} />
		</InspectorFocusProvider>
	);
}
