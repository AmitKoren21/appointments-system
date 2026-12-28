// Appointments tab: book an appointment for a customer, and the appointments of a chosen day, to change or cancel
import { useEffect, useState } from 'react';
import {
  Button, Card, CardContent, MenuItem, Stack, TableCell, TableRow, TextField, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { formatTime, hasPassed, today } from '../dates.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import ChangeAppointmentDialog from './ChangeAppointmentDialog.jsx';
import ListTable from './ListTable.jsx';
import NewAppointmentForm from './NewAppointmentForm.jsx';
import PickerField from './PickerField.jsx';
import StatusChip from './StatusChip.jsx';

const ALL_EMPLOYEES = 'all'; // the filter shows every employee's appointments

// One row of the day table. Cancelled rows are grey and crossed out, except the status chip.
// An appointment that ended can't be changed, so the history stays as it was.
function AppointmentRow({ appointment: a, onChange, onCancel }) {
  const isScheduled = a.status === 'scheduled';
  const textStyle = isScheduled ? {} : { color: 'text.secondary', textDecoration: 'line-through' };

  return (
    <TableRow hover>
      <TableCell sx={textStyle}><span dir="ltr">{formatTime(a.start_time)}–{formatTime(a.end_time)}</span></TableCell>
      <TableCell sx={textStyle}>{a.employee_name}</TableCell>
      <TableCell sx={textStyle}>{a.full_name}</TableCell>
      <TableCell sx={textStyle}>{a.phone}</TableCell>
      <TableCell sx={textStyle}>{a.service_name}</TableCell>
      <TableCell sx={textStyle}>₪{Number(a.price)}</TableCell>
      <TableCell><StatusChip appointment={a} /></TableCell>
      <TableCell>
        {isScheduled && !hasPassed(a.end_time) && <Button size="small" onClick={() => onChange(a)}>{t('appointments.change')}</Button>}
        {isScheduled && <Button size="small" color="error" onClick={() => onCancel(a.id)}>{t('common.cancel')}</Button>}
      </TableCell>
    </TableRow>
  );
}

// slug: the booking link name. customers, services, employees: lists for the form. version / onChange: see Dashboard.
function AppointmentsTab({ slug, customers, services, employees, version, onChange }) {
  const { showMessage, confirm } = useFeedback();
  const [day, setDay] = useState(today());
  const [appointments, setAppointments] = useState(null); // null until loaded
  const [employeeFilter, setEmployeeFilter] = useState(ALL_EMPLOYEES); // or the id of one employee
  const [changing, setChanging] = useState(null); // the appointment in the change dialog

  // Load the day's appointments when the day changes or after a change
  useEffect(() => {
    api(`/api/appointments?date=${day}`)
      .then(setAppointments)
      .catch((err) => showMessage(err.message, 'error'));
  }, [day, version]);

  // Cancels an appointment after confirmation (the time becomes free again)
  const cancel = async (id) => {
    if (!(await confirm(t('appointments.confirmCancel'), t('appointments.confirmCancelButton')))) return;
    try {
      await api(`/api/appointments/${id}/cancel`, { method: 'PATCH' });
      showMessage(t('appointments.cancelled'));
      onChange();
    } catch (err) { showMessage(err.message, 'error'); }
  };

  // After booking or changing, show the day of the appointment, whoever it is with
  const booked = (date) => { setChanging(null); setDay(date); setEmployeeFilter(ALL_EMPLOYEES); onChange(); };

  const shownAppointments = appointments?.filter(
    (a) => employeeFilter === ALL_EMPLOYEES || a.employee_id === employeeFilter
  );

  const headers = ['time', 'employee', 'customer', 'phone', 'service', 'price', 'status'].map((key) => t(`appointments.${key}`));

  return (
    <>
      <NewAppointmentForm
        slug={slug} customers={customers} services={services} employees={employees} version={version} onBooked={booked}
      />
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Typography variant="h2">{t('appointments.dayTitle')}</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ width: { xs: '100%', sm: 'auto' } }}>
              <TextField
                select label={t('appointments.employee')} value={employeeFilter} sx={{ minWidth: 140 }}
                onChange={(e) => setEmployeeFilter(e.target.value)}
              >
                <MenuItem value={ALL_EMPLOYEES}>{t('appointments.allEmployees')}</MenuItem>
                {(employees ?? []).map((e) => <MenuItem key={e.id} value={e.id}>{e.full_name}</MenuItem>)}
              </TextField>
              <PickerField value={day} onChange={setDay} />
            </Stack>
          </Stack>
          <ListTable headers={[...headers, '']} isEmpty={shownAppointments?.length === 0} emptyText={t('appointments.empty')}>
            {shownAppointments?.map((a) => <AppointmentRow key={a.id} appointment={a} onChange={setChanging} onCancel={cancel} />)}
          </ListTable>
        </CardContent>
      </Card>
      {changing && services && employees && (
        <ChangeAppointmentDialog
          appointment={changing} services={services} employees={employees} version={version}
          onSaved={booked} onClose={() => setChanging(null)}
        />
      )}
    </>
  );
}

export default AppointmentsTab;
