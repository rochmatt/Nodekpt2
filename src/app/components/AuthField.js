'use client';

/**
 * Lovable-style labelled input for the auth pages: uppercase label, optional
 * left icon and right slot (e.g. a show/hide-password toggle), rounded field
 * with a teal focus ring. Controlled via value + onChange.
 */
import styles from '../auth/auth.module.css';

export default function AuthField({ label, icon, rightSlot, id, ...rest }) {
  return (
    <label className={styles.fieldBlock} htmlFor={id}>
      <span className={styles.fieldLabel}>{label}</span>
      <div className={styles.fieldWrap}>
        {icon && <span className={styles.fieldIcon}>{icon}</span>}
        <input
          id={id}
          {...rest}
          className={`${styles.fieldInput} ${icon ? styles.hasIcon : ''} ${rightSlot ? styles.hasRight : ''}`}
        />
        {rightSlot && <span className={styles.fieldRight}>{rightSlot}</span>}
      </div>
    </label>
  );
}
