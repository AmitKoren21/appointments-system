// "My account" button in the header of the business screen: opens a menu with change password and log out
import { useState } from 'react';
import { Button, Menu, MenuItem } from '@mui/material';
import { t } from '../i18n.js';
import ChangePasswordDialog from './ChangePasswordDialog.jsx';

// email: of the logged-in business. onLogout: called by the log out item.
function AccountMenu({ email, onLogout }) {
  const [anchor, setAnchor] = useState(null); // the button the menu opens under, null = closed
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);

  const openPassword = () => {
    setAnchor(null);
    setIsPasswordOpen(true);
  };

  return (
    <>
      <Button
        onClick={(e) => setAnchor(e.currentTarget)} aria-haspopup="menu" aria-expanded={Boolean(anchor)}
        sx={{ color: 'common.white', minHeight: 36, flexShrink: 0 }}
      >
        {t('account.menu')}
      </Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem onClick={openPassword}>{t('account.changePassword')}</MenuItem>
        <MenuItem onClick={onLogout}>{t('auth.logout')}</MenuItem>
      </Menu>
      {isPasswordOpen && <ChangePasswordDialog email={email} onClose={() => setIsPasswordOpen(false)} />}
    </>
  );
}

export default AccountMenu;
