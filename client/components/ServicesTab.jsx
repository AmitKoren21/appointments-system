// Services tab: add a service, and the list of services with duration and price
import { useState } from 'react';
import { Button, Card, CardContent, Stack, TableCell, TableRow, TextField, Typography } from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import ListTable from './ListTable.jsx';

const EMPTY_FORM = { name: '', duration_minutes: '', price: '' };
const DURATION_STEP = 5; // minutes

// services: the business's services (loaded by Dashboard, null until loaded). onChange: reload after adding.
function ServicesTab({ services, onChange }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSending, send] = useSending();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Add a new service
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      await api('/api/services', { method: 'POST', body: JSON.stringify(form) });
      setForm(EMPTY_FORM);
      showMessage(t('services.added'));
      onChange();
    });
  };

  return (
    <>
      <Card sx={{ mb: 3 }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h2" sx={{ mb: 2 }}>{t('services.addTitle')}</Typography>
          <Stack component="form" onSubmit={submit} direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={t('services.serviceName')} name="name" value={form.name} onChange={update} required fullWidth />
            <TextField
              label={t('services.durationMinutes')} name="duration_minutes" type="number" value={form.duration_minutes}
              onChange={update} required fullWidth slotProps={{ htmlInput: { min: DURATION_STEP, step: DURATION_STEP } }}
            />
            <TextField
              label={t('services.priceShekel')} name="price" type="number" value={form.price}
              onChange={update} required fullWidth slotProps={{ htmlInput: { min: 0 } }}
            />
            <Button type="submit" variant="contained" disabled={isSending} sx={{ flexShrink: 0 }}>{t('common.add')}</Button>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h2">{t('services.listTitle')}</Typography>
          <ListTable
            headers={[t('services.name'), t('services.duration'), t('services.price')]}
            isEmpty={services?.length === 0}
            emptyText={t('services.empty')}
          >
            {services?.map((s) => (
              <TableRow key={s.id} hover>
                <TableCell>{s.name}</TableCell>
                <TableCell>{t('common.minutes', { n: s.duration_minutes })}</TableCell>
                <TableCell>₪{Number(s.price)}</TableCell>
              </TableRow>
            ))}
          </ListTable>
        </CardContent>
      </Card>
    </>
  );
}

export default ServicesTab;
