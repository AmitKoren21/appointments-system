// Services tab: add or edit a service, and the list of services with duration and price.
// Also used in the services step of the setup.
import { useEffect, useState } from 'react';
import { Button, Card, CardContent, Stack, TableCell, TableRow, TextField, Typography } from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import ListTable from './ListTable.jsx';

const EMPTY_FORM = { id: null, name: '', duration_minutes: '', price: '' };
const DURATION_STEP = 5; // minutes
const PRICE_STEP = 0.01; // one agora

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
      const body = JSON.stringify({ name: form.name, duration_minutes: form.duration_minutes, price: form.price });
      if (form.id) await api(`/api/services/${form.id}`, { method: 'PUT', body });
      else await api('/api/services', { method: 'POST', body });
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

// services: the business's services (loaded by Dashboard, null until loaded). onChange: reload after a change.
function ServicesTab({ services, onChange }) {
  const [editing, setEditing] = useState(null);
  const saved = () => { setEditing(null); onChange(); };

  return (
    <>
      <ServiceForm editing={editing} onSaved={saved} onCancelEdit={() => setEditing(null)} />

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h2">{t('services.listTitle')}</Typography>
          <ListTable
            headers={[t('services.name'), t('services.duration'), t('services.price'), '']}
            isEmpty={services?.length === 0}
            emptyText={t('services.empty')}
          >
            {services?.map((s) => (
              <TableRow key={s.id} hover>
                <TableCell>{s.name}</TableCell>
                <TableCell>{t('common.minutes', { n: s.duration_minutes })}</TableCell>
                <TableCell>₪{Number(s.price)}</TableCell>
                <TableCell><Button size="small" onClick={() => setEditing(s)}>{t('common.edit')}</Button></TableCell>
              </TableRow>
            ))}
          </ListTable>
        </CardContent>
      </Card>
    </>
  );
}

export default ServicesTab;
