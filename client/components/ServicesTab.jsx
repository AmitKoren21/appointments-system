// Services tab: add or edit a service, and the list of services with duration, price and active / hidden.
// Also used in the services step of the setup.
import { useEffect, useState } from 'react';
import {
  Button, Card, CardContent, Chip, Stack, TableCell, TableRow, TextField, Typography,
} from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import ListTable from './ListTable.jsx';

const EMPTY_FORM = { id: null, name: '', duration_minutes: '', price: '', active: true };
const DURATION_STEP = 5; // minutes
const PRICE_STEP = 0.01; // one agora

// Sends all the fields of an existing service
function updateService({ id, name, duration_minutes, price, active }) {
  return api(`/api/services/${id}`, { method: 'PUT', body: JSON.stringify({ name, duration_minutes, price, active }) });
}

// Add / edit form. editing: the service being edited, or null for "add".
function ServiceForm({ editing, onSaved, onCancelEdit }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSending, send] = useSending();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Clicking "edit" in the table fills the form with that service. Number(): "120.00" is shown as 120.
  useEffect(() => {
    setForm(editing ? { ...editing, price: Number(editing.price) } : EMPTY_FORM);
  }, [editing]);

  // Save: update when editing, otherwise add
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      if (form.id) await updateService(form);
      else await api('/api/services', { method: 'POST', body: JSON.stringify(form) });
      showMessage(form.id ? t('services.updated') : t('services.added'));
      setForm(EMPTY_FORM);
      onSaved();
    });
  };

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h2" sx={{ mb: 2 }}>{form.id ? t('services.editTitle') : t('services.addTitle')}</Typography>
        <Stack component="form" onSubmit={submit} direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label={t('services.serviceName')} name="name" value={form.name} onChange={update} required fullWidth />
          <TextField
            label={t('services.durationMinutes')} name="duration_minutes" type="number" value={form.duration_minutes}
            onChange={update} required fullWidth slotProps={{ htmlInput: { min: DURATION_STEP, step: DURATION_STEP } }}
          />
          <TextField
            label={t('services.priceShekel')} name="price" type="number" value={form.price}
            onChange={update} required fullWidth slotProps={{ htmlInput: { min: 0, step: PRICE_STEP } }}
          />
          <Button type="submit" variant="contained" disabled={isSending} sx={{ flexShrink: 0 }}>
            {form.id ? t('common.save') : t('common.add')}
          </Button>
          {form.id && (
            <Button variant="outlined" onClick={onCancelEdit} sx={{ flexShrink: 0 }}>{t('services.cancelEdit')}</Button>
          )}
        </Stack>
        {form.id && (
          <Typography variant="body2" sx={{ mt: 2, color: 'text.secondary' }}>{t('services.editNote')}</Typography>
        )}
      </CardContent>
    </Card>
  );
}

// One row of the list
function ServiceRow({ service, onEdit, onToggleActive }) {
  const { name, duration_minutes, price, active } = service;
  return (
    <TableRow hover>
      <TableCell>{name}</TableCell>
      <TableCell>{t('common.minutes', { n: duration_minutes })}</TableCell>
      <TableCell>₪{Number(price)}</TableCell>
      <TableCell>
        <Chip
          size="small" label={active ? t('services.active') : t('services.inactive')}
          color={active ? 'success' : 'default'} variant={active ? 'filled' : 'outlined'}
        />
      </TableCell>
      <TableCell>
        <Button size="small" onClick={() => onEdit(service)}>{t('common.edit')}</Button>
        <Button size="small" color={active ? 'error' : 'primary'} onClick={() => onToggleActive(service)}>
          {active ? t('services.deactivate') : t('services.activate')}
        </Button>
      </TableCell>
    </TableRow>
  );
}

// services: the business's services, active and hidden (loaded by Dashboard, null until loaded). onChange: reload after a change.
function ServicesTab({ services, onChange }) {
  const { showMessage, confirm } = useFeedback();
  const [editing, setEditing] = useState(null);
  const saved = () => { setEditing(null); onChange(); };

  // Services are never deleted, because past appointments and the reports point to them
  const toggleActive = async (service) => {
    if (service.active && !(await confirm(t('services.confirmDeactivate'), t('services.confirmDeactivateButton')))) return;
    try {
      await updateService({ ...service, active: !service.active });
      showMessage(service.active ? t('services.deactivated') : t('services.activated'));
      saved(); // also closes the edit form, which may hold the old status
    } catch (err) { showMessage(err.message, 'error'); }
  };

  return (
    <>
      <ServiceForm editing={editing} onSaved={saved} onCancelEdit={() => setEditing(null)} />

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h2">{t('services.listTitle')}</Typography>
          <ListTable
            headers={[t('services.name'), t('services.duration'), t('services.price'), t('services.status'), '']}
            isEmpty={services?.length === 0}
            emptyText={t('services.empty')}
          >
            {services?.map((s) => (
              <ServiceRow key={s.id} service={s} onEdit={setEditing} onToggleActive={toggleActive} />
            ))}
          </ListTable>
        </CardContent>
      </Card>
    </>
  );
}

export default ServicesTab;
