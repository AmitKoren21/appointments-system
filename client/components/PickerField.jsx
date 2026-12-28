// Date field: the MUI date picker, opened by a click anywhere in the field.
// The rest of the app keeps dates as 'YYYY-MM-DD', so the value is converted here only.
import { useState } from 'react';
import dayjs from 'dayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';

const DATE_FORMAT = 'YYYY-MM-DD';

// value: text, '' = empty. onChange(text): called with the chosen date.
// required, fullWidth: like in a TextField. Everything else (label, minDate...) goes to the MUI picker.
function PickerField({ value, onChange, required, fullWidth, ...props }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <DatePicker
      {...props}
      value={value ? dayjs(value) : null}
      onChange={(date) => onChange(date ? date.format(DATE_FORMAT) : '')}
      open={isOpen}
      onOpen={() => setIsOpen(true)}
      onClose={() => setIsOpen(false)}
      slotProps={{
        field: { readOnly: true }, // chosen from the calendar, not typed, so the value is always a real date
        textField: { required, fullWidth, onClick: () => setIsOpen(true) },
      }}
    />
  );
}

export default PickerField;
