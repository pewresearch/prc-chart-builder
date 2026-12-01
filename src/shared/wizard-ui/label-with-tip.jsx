/**
 * Field label with a WizardControlTip info button beside it.
 */
import { StyledLabel } from '../../chart/edit/control-ui';
import WizardControlTip from './wizard-control-tip';

/**
 * Pair this with the field's own `hideLabelFromVision` label so the field keeps
 * its accessible name.
 *
 * @param {Object}                    props
 * @param {import('react').ReactNode} props.children Visible label.
 * @param {string}                    props.tipLabel Accessible name for the help button.
 * @param {string}                    props.tipText  Help copy shown in the popover.
 */
export default function LabelWithTip({ children, tipLabel, tipText }) {
	return (
		<StyledLabel className="prc-chart-modal__control-label-with-tip">
			{children}
			<WizardControlTip label={tipLabel} text={tipText} />
		</StyledLabel>
	);
}
