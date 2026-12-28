// Employees tab: add or edit an employee and their services, and the list with hours and active / inactive.
// Also used in the employees step of the setup.
import { useEffect, useState } from 'react';
import {
  Button, Card, CardContent, Checkbox, Chip, FormControlLabel, FormGroup, Stack, TableCell, TableRow, TextField, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import { getServiceLabel } from '../services.js';
import useSending from '../useSending.js';
import EmployeeHoursDialog from './EmployeeHoursDialog.jsx';
import ListTable from './ListTable.jsx';

// service_ids: null = the checkboxes weren't touched yet, which means all the services
const EMPTY_FORM = { id: null, full_name: '', active: true, service_ids: null };

// Sends all the fields of an existing employee
function updateEmployee({ id, full_name, active, service_ids }) {
  return api(`/api/employees/${id}`, { method: 'PUT', body: JSON.stringify({ full_name, active, service_ids }) });
}

// Add / edit form. editing: the employee being edited, or null for "add".
function EmployeeForm({ editing, services, onSaved, onCancelEdit }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSending, send] = useSending();

  // Clicking "edit" in the table fills the form with that employee
  useEffect(() => { setForm(editing ?? EMPTY_FORM); }, [editing]);

  const serviceIds = form.service_ids ?? services.map((s) => s.id);
  const toggleService = (id) => setForm({
    ...form,
    service_ids: serviceIds.includes(id) ? serviceIds.filter((other) => other !== id) : [...serviceIds, id],
  });

  // Save: update when editing, otherwise add
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      const employee = { ...form, service_ids: serviceIds };
      if (form.id) await updateEmployee(employee);
      else await api('/api/employees', { method: 'POST', body: JSON.stringify(employee) });
      showMessage(form.id ? t('employees.updated') : t('employees.added'));
      setForm(EMPTY_FORM);
      onSaved();
    });
  };

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h2">{form.id ? t('employees.editTitle') : t('employees.addTitle')}</Typography>
        <Typography variant="body2" sx={{ mt: 0.5, mb: 2, color: 'text.secondary' }}>{t('employees.subtitle')}</Typography>
        <Stack component="form" onSubmit={submit} spacing={1.5} sx={{ alignItems: 'start' }}>
          <TextField
            label={t('employees.fullName')} value={form.full_name} required fullWidth sx={{ maxWidth: 400 }}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
          />
          <Typography variant="body2">{services.length > 0 ? t('employees.whichServices') : t('employees.noServicesYet')}</Typography>
          <FormGroup row>
            {services.map((s) => (
              <FormControlLabel
                key={s.id} label={getServiceLabel(s)}
                control={<Checkbox checked={serviceIds.includes(s.id)} onChange={() => toggleService(s.id)} />}
              />
            ))}
          </FormGroup>
          <Stack direction="row" spacing={2}>
            <Button type="submit" variant="contained" disabled={isSending}>{form.id ? t('common.save') : t('common.add')}</Button>
            {form.id && <Button variant="outlined" onClick={onCancelEdit}>{t('employees.cancelEdit')}</Button>}
          </Stack>
        </Stack>
      </CardContent>
    </Card>
  );
}

// One row of the list. The names of the services come from the services list.
function EmployeeRow({ employee, services, onEdit, onEditHours, onToggleActive }) {
  const serviceNames = services.filter((s) => employee.service_ids.includes(s.id)).map(getServiceLabel);
  return (
    <TableRow hover>
      <TableCell>{employee.full_name}</TableCell>
      <TableCell sx={{ whiteSpace: 'normal' }}>{serviceNames.join(', ') || t('employees.noServices')}</TableCell>
      <TableCell>{employee.working_hours.length > 0 ? t('employees.ownHours') : t('employees.openingHours')}</TableCell>
      <TableCell>
        <Chip
          size="small" label={employee.active ? t('employees.active') : t('employees.inactive')}
          color={employee.active ? 'success' : 'default'} variant={employee.active ? 'filled' : 'outlined'}
        />
      </TableCell>
      <TableCell>
        <Button size="small" onClick={() => onEdit(employee)}>{t('common.edit')}</Button>
        <Button size="small" onClick={() => onEditHours(employee)}>{t('employees.editHours')}</Button>
        <Button size="small" color={employee.active ? 'error' : 'primary'} onClick={() => onToggleActive(employee)}>
          {employee.active ? t('employees.deactivate') : t('employees.activate')}
        </Button>
      </TableCell>
    </TableRow>
  );
}

// employees, services, openingHours: loaded by Dashboard, null until loaded. onChange: reload the lists after a change.
function EmployeesTab({ employees, services, openingHours, onChange }) {
  const { showMessage, confirm } = useFeedback();
  const [editing, setEditing] = useState(null);
  // The id and not the employee, so the open dialog shows the new list after every change
  const [hoursEmployeeId, setHoursEmployeeId] = useState(null);
  const hoursEmployee = employees?.find((e) => e.id === hoursEmployeeId);

  // Employees are never deleted, because their past appointments point to them
  const toggleActive = async (employee) => {
    if (employee.active && !(await confirm(t('employees.confirmDeactivate'), t('employees.confirmDeactivateButton')))) return;
    try {
      await updateEmployee({ ...employee, active: !employee.active });
      showMessage(employee.active ? t('employees.deactivated') : t('employees.activated'));
      setEditing(null); // the form may hold the old status
      onChange();
    } catch (err) { showMessage(err.message, 'error'); }
  };

  const saved = () => { setEditing(null); onChange(); };

  return (
    <>
      <EmployeeForm editing={editing} services={services ?? []} onSaved={saved} onCancelEdit={() => setEditing(null)} />
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h2">{t('employees.listTitle')}</Typography>
          <ListTable
            headers={[t('employees.name'), t('employees.services'), t('employees.hours'), t('employees.status'), '']}
            isEmpty={employees?.length === 0}
            emptyText={t('employees.empty')}
          >
            {employees?.map((e) => (
              <EmployeeRow
                key={e.id} employee={e} services={services ?? []}
                onEdit={setEditing} onEditHours={() => setHoursEmployeeId(e.id)} onToggleActive={toggleActive}
              />
            ))}
          </ListTable>
        </CardContent>
      </Card>
      {hoursEmployee && openingHours && (
        <EmployeeHoursDialog
          employee={hoursEmployee} openingHours={openingHours} onChange={onChange} onClose={() => setHoursEmployeeId(null)}
        />
      )}
    </>
  );
}

export default EmployeesTab;
