// Customers tab: add or edit a customer, and the customer list with search, history, edit and delete
import { useEffect, useState } from 'react';
import { Button, Card, CardContent, Stack, TableCell, TableRow, TextField, Typography } from '@mui/material';
import { api } from '../api.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import useSending from '../useSending.js';
import CustomerHistoryDialog from './CustomerHistoryDialog.jsx';
import ListTable from './ListTable.jsx';

const EMPTY_FORM = { id: null, full_name: '', phone: '', email: '' };

// Add / edit form. editing: the customer being edited, or null for "add".
function CustomerForm({ editing, onSaved, onCancelEdit }) {
  const { showMessage } = useFeedback();
  const [form, setForm] = useState(EMPTY_FORM);
  const [isSending, send] = useSending();
  const update = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Clicking "edit" in the table fills the form with that customer
  useEffect(() => {
    setForm(editing ? { ...editing, email: editing.email || '' } : EMPTY_FORM);
  }, [editing]);

  // Save: update when editing, otherwise add
  const submit = (e) => {
    e.preventDefault();
    send(async () => {
      const body = JSON.stringify({ full_name: form.full_name, phone: form.phone, email: form.email });
      if (form.id) await api(`/api/customers/${form.id}`, { method: 'PUT', body });
      else await api('/api/customers', { method: 'POST', body });
      showMessage(form.id ? t('customers.updated') : t('customers.added'));
      setForm(EMPTY_FORM);
      onSaved();
    });
  };

  const ltr = { htmlInput: { dir: 'ltr' } };

  return (
    <Card sx={{ mb: 3 }}>
      <CardContent sx={{ p: 3 }}>
        <Typography variant="h2" sx={{ mb: 2 }}>{form.id ? t('customers.editTitle') : t('customers.addTitle')}</Typography>
        <Stack component="form" onSubmit={submit} direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          <TextField label={t('customers.fullName')} name="full_name" value={form.full_name} onChange={update} required fullWidth />
          <TextField label={t('customers.phone')} name="phone" type="tel" value={form.phone} onChange={update} required fullWidth slotProps={ltr} />
          <TextField label={t('customers.email')} name="email" type="email" value={form.email} onChange={update} fullWidth slotProps={ltr} />
          <Button type="submit" variant="contained" disabled={isSending} sx={{ flexShrink: 0 }}>{t('common.save')}</Button>
          {form.id && (
            <Button variant="outlined" onClick={onCancelEdit} sx={{ flexShrink: 0 }}>{t('customers.cancelEdit')}</Button>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}

// version: goes up after every change (Dashboard). onChange: tell Dashboard something changed.
function CustomersTab({ version, onChange }) {
  const { showMessage, confirm } = useFeedback();
  const [search, setSearch] = useState('');
  const [customers, setCustomers] = useState(null); // null until loaded
  const [editing, setEditing] = useState(null);
  const [historyCustomer, setHistoryCustomer] = useState(null); // the customer in the history dialog

  // Load the list again when the search text changes or after a change
  useEffect(() => {
    api(`/api/customers?search=${encodeURIComponent(search)}`)
      .then(setCustomers)
      .catch((err) => showMessage(err.message, 'error'));
  }, [search, version]);

  // Deletes a customer after confirmation (their appointments are deleted too)
  const remove = async (id) => {
    if (!(await confirm(t('customers.confirmDelete'), t('customers.confirmDeleteButton')))) return;
    try {
      await api(`/api/customers/${id}`, { method: 'DELETE' });
      showMessage(t('customers.deleted'));
      if (editing?.id === id) setEditing(null);
      onChange();
    } catch (err) { showMessage(err.message, 'error'); }
  };

  const saved = () => { setEditing(null); onChange(); };

  return (
    <>
      <CustomerForm editing={editing} onSaved={saved} onCancelEdit={() => setEditing(null)} />

      <Card>
        <CardContent sx={{ p: 3 }}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Typography variant="h2">{t('customers.listTitle')}</Typography>
            <TextField
              type="search" placeholder={t('customers.searchPlaceholder')}
              value={search} onChange={(e) => setSearch(e.target.value)}
            />
          </Stack>
          <ListTable
            headers={[t('customers.name'), t('customers.phone'), t('customers.email'), '']}
            isEmpty={customers?.length === 0}
            emptyText={t('customers.empty')}
          >
            {customers?.map((c) => (
              <TableRow key={c.id} hover>
                <TableCell>{c.full_name}</TableCell>
                <TableCell>{c.phone}</TableCell>
                <TableCell>{c.email}</TableCell>
                <TableCell>
                  <Button size="small" onClick={() => setHistoryCustomer(c)}>{t('customers.history')}</Button>
                  <Button size="small" onClick={() => setEditing(c)}>{t('common.edit')}</Button>
                  <Button size="small" color="error" onClick={() => remove(c.id)}>{t('common.delete')}</Button>
                </TableCell>
              </TableRow>
            ))}
          </ListTable>
        </CardContent>
      </Card>
      {historyCustomer && <CustomerHistoryDialog customer={historyCustomer} onClose={() => setHistoryCustomer(null)} />}
    </>
  );
}

export default CustomersTab;
