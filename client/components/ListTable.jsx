// A framed table with a header row, and a friendly text when there are no rows
import {
  Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';

// headers: column titles. isEmpty: show emptyText instead of the rows. children: the <TableRow>s.
function ListTable({ headers, isEmpty, emptyText, children }) {
  return (
    <TableContainer component={Paper} variant="outlined" sx={{ mt: 2 }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {headers.map((header, i) => <TableCell key={i}>{header}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {isEmpty ? (
            <TableRow>
              <TableCell colSpan={headers.length} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                {emptyText}
              </TableCell>
            </TableRow>
          ) : children}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

export default ListTable;
