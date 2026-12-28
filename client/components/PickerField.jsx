// Date or time field: the MUI date and time pickers, opened by a click anywhere in the field.
// The rest of the app keeps dates as 'YYYY-MM-DD' and times as 'HH:MM', so the values are converted here only.
import { useState } from 'react';
import dayjs from 'dayjs';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { TimePicker } from '@mui/x-date-pickers/TimePicker';

// For each type: the MUI component, the text format, and how to read the text into a dayjs date
const TYPES = {
  date: { Picker: DatePicker, format: 'YYYY-MM-DD', parse: (text) => dayjs(text) },
  time: { Picker: TimePicker, format: 'HH:mm', parse: (text) => dayjs(`2000-01-01T${text}`) }, // the day doesn't matter
};

// type: 'date' (the default) or 'time'. value: text, '' = empty. onChange(text): called with the chosen value.
// required, fullWidth: like in a TextField. Everything else (label, minDate...) goes to the MUI picker.
function PickerField({ type = 'date', value, onChange, required, fullWidth, ...props }) {
  const [isOpen, setIsOpen] = useState(false);
  const { Picker, format, parse } = TYPES[type];

  return (
    <Picker
      {...props}
      value={value ? parse(value) : null}
      onChange={(date) => onChange(date ? date.format(format) : '')}
      open={isOpen}
      onOpen={() => setIsOpen(true)}
      onClose={() => setIsOpen(false)}
      slotProps={{
        field: { readOnly: true }, // chosen from the list, not typed, so the value is always a real date
        textField: { required, fullWidth, onClick: () => setIsOpen(true) },
      }}
    />
  );
}

export default PickerField;
