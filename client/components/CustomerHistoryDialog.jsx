// Dialog with all the appointments of one customer, newest first, opened from the customers list
import { useEffect, useState } from 'react';
import {
  Button, Dialog, DialogActions, DialogContent, DialogTitle, TableCell, TableRow, Typography, useMediaQuery,
} from '@mui/material';
import { api } from '../api.js';
import { formatDate, formatTime } from '../dates.js';
import { useFeedback } from '../feedback.jsx';
import { t } from '../i18n.js';
import ListTable from './ListTable.jsx';
import StatusChip from './StatusChip.jsx';

const HEADERS = ['date', 'time', 'service', 'employee', 'price', 'status', 'notes'].map((key) => t(`appointments.${key}`));

// customer: from the customers list
function CustomerHistoryDialog({ customer, onClose }) {
  const { showMessage } = useFeedback();
  const isPhone = useMediaQuery((theme) => theme.breakpoints.down('sm'));
  const [appointments, setAppointments] = useState(null); // null until loaded

  useEffect(() => {
    api(`/api/customers/${customer.id}/appointments`)
      .then(setAppointments)
      .catch((err) => showMessage(err.message, 'error'));
  }, [customer.id]);

  return (
    <Dialog open onClose={onClose} fullScreen={isPhone} maxWidth="md" fullWidth>
      <DialogTitle>{t('customerHistory.title', { name: customer.full_name })}</DialogTitle>
      <DialogContent sx={{ px: { xs: 2, sm: 3 } }}>
        {appointments?.length > 0 && (
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>{t('customerHistory.count', { n: appointments.length })}</Typography>
        )}
        <ListTable headers={HEADERS} isEmpty={appointments?.length === 0} emptyText={t('customerHistory.empty')}>
          {appointments?.map((a) => (
            <TableRow key={a.id} hover>
              <TableCell>{formatDate(a.start_time)}</TableCell>
              <TableCell>{formatTime(a.start_time)}</TableCell>
              <TableCell>{a.service_name}</TableCell>
              <TableCell>{a.employee_name}</TableCell>
              <TableCell>₪{Number(a.price)}</TableCell>
              <TableCell><StatusChip appointment={a} /></TableCell>
              <TableCell sx={{ whiteSpace: 'normal' }}>{a.notes}</TableCell>
            </TableRow>
          ))}
        </ListTable>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} color="inherit">{t('common.close')}</Button>
      </DialogActions>
    </Dialog>
  );
}

export default CustomerHistoryDialog;
