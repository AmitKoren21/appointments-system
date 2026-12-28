// Date or time field that opens the browser's calendar or time list when clicked anywhere.
// By default Chrome opens it only from the small icon; a click on the text just marks the day or the hour.
import { TextField } from '@mui/material';

// showPicker() opens the same list as the icon. Old browsers don't have it, so there the field stays as it was.
const openPicker = (e) => e.target.showPicker?.();

// type: 'date' or 'time'. min, step: limits of the HTML input. Everything else goes to the TextField.
function PickerField({ min, step, ...props }) {
  return (
    <TextField
      {...props}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { min, step, onClick: openPicker, style: { cursor: 'pointer' } } }}
    />
  );
}

export default PickerField;
