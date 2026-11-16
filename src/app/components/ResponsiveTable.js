'use client';

/**
 * ResponsiveTable — render a data set as a real <table> on desktop and as a
 * stacked card list on phones, from a SINGLE column definition. No horizontal
 * page scroll on mobile; the table view is the only thing allowed to scroll
 * (and only on the tablet in-between range).
 *
 * Both layouts are rendered into the DOM and toggled by a CSS media query at
 * 768px (= Tailwind `md`), so there's no JS viewport check, no SSR/hydration
 * mismatch, and no flash. See ResponsiveTable.module.css.
 *
 * Column shape:
 *   {
 *     key:        string                  // unique
 *     header:     ReactNode               // <th> content + default mobile label
 *     render:     (row) => ReactNode      // cell content (both views)
 *     primary?:   boolean                 // mobile: card title (no label)
 *     mobileHeader?: boolean              // mobile: top-right of card (badges/status)
 *     mobileFullWidth?: boolean           // mobile: full-width row at bottom (actions)
 *     mobileHidden?: boolean              // mobile: omit from the card
 *     mobileLabel?: string                // override the mobile label
 *     align?:     'left'|'center'|'right' // desktop cell alignment
 *     headerStyle?, cellStyle?: object    // optional desktop inline styles
 *   }
 *
 * Props:
 *   columns   Column[]
 *   data      any[]
 *   rowKey    (row) => string
 *   empty?    ReactNode                   // shown (in both views) when data is []
 *   rowHref?  (row) => string             // makes each MOBILE card a link. Do NOT
 *                                         // combine with interactive cells (nested
 *                                         // anchors are invalid) — use an action
 *                                         // column instead in that case.
 */

import Link from 'next/link';
import styles from './ResponsiveTable.module.css';
import { Table } from '@/components/ui/table';

function alignClass(align) {
  if (align === 'right') return styles.alignRight;
  if (align === 'center') return styles.alignCenter;
  return undefined;
}

export default function ResponsiveTable({ columns, data, rowKey, empty = null, rowHref, onRowClick, rowStyle, tableStyle }) {
  if (!data || data.length === 0) {
    return empty ? <div className={styles.empty}>{empty}</div> : null;
  }

  // Partition columns by their role in the mobile card.
  const primaryCol = columns.find((c) => c.primary);
  const headerExtras = columns.filter((c) => c.mobileHeader);
  const fullWidthCols = columns.filter((c) => c.mobileFullWidth);
  const bodyCols = columns.filter(
    (c) => !c.primary && !c.mobileHeader && !c.mobileFullWidth && !c.mobileHidden,
  );

  return (
    <>
      {/* ---- Desktop: real table ---- */}
      <div className={styles.tableView}>
        <div className={styles.scroll}>
          <Table className={styles.table} style={tableStyle}>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key} className={alignClass(c.align)} style={c.headerStyle}>
                    {c.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.map((row) => (
                <tr
                  key={rowKey(row)}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  style={{ ...(onRowClick ? { cursor: 'pointer' } : null), ...(rowStyle ? rowStyle(row) : null) }}
                >
                  {columns.map((c) => (
                    <td key={c.key} className={alignClass(c.align)} style={c.cellStyle}>
                      {c.render(row)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      </div>

      {/* ---- Mobile: stacked cards ---- */}
      <div className={styles.cardView}>
        {data.map((row) => {
          const hasHead = !!primaryCol || headerExtras.length > 0;
          const hasBody = bodyCols.length > 0;
          const inner = (
            <>
              {hasHead && (
                <div className={styles.cardHead}>
                  {primaryCol && (
                    <div className={styles.cardTitle}>{primaryCol.render(row)}</div>
                  )}
                  {headerExtras.length > 0 && (
                    <div className={styles.cardHeadExtra}>
                      {headerExtras.map((c) => (
                        <span key={c.key}>{c.render(row)}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {hasHead && hasBody && <div className={styles.cardDivider} />}

              {hasBody && (
                <div className={styles.cardRows}>
                  {bodyCols.map((c) => (
                    <div key={c.key} className={styles.cardRow}>
                      <span className={styles.cardLabel}>{c.mobileLabel ?? c.header}</span>
                      <span className={styles.cardValue}>{c.render(row)}</span>
                    </div>
                  ))}
                </div>
              )}

              {fullWidthCols.length > 0 && (
                <div className={styles.cardFull}>
                  {fullWidthCols.map((c) => (
                    <div key={c.key} style={{ flex: '1 1 auto', minWidth: 0 }}>
                      {c.render(row)}
                    </div>
                  ))}
                </div>
              )}
            </>
          );

          // Whole-card link only when no full-width interactive cells exist
          // (avoids nesting <a> inside <a>).
          if (rowHref && fullWidthCols.length === 0) {
            return (
              <Link key={rowKey(row)} href={rowHref(row)} className={styles.card} style={rowStyle ? rowStyle(row) : undefined}>
                {inner}
              </Link>
            );
          }
          return (
            <div
              key={rowKey(row)}
              className={styles.card}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              style={{ ...(onRowClick ? { cursor: 'pointer' } : null), ...(rowStyle ? rowStyle(row) : null) }}
            >
              {inner}
            </div>
          );
        })}
      </div>
    </>
  );
}
