/**
 * NodeKPT's outbound addresses: what a seller's panel sees when NodeKPT calls its API, so
 * the ones to allow in a token IP allow-list. The server egresses on BOTH families
 * (checked 2026-10-08 against api.ipify.org / api64.ipify.org) and Node may pick either
 * when the panel has an AAAA record, so guides must list both.
 */
export const NODEKPT_EGRESS_V4 = '194.233.73.198';
export const NODEKPT_EGRESS_V6 = '2407:3640:2340:7180::1';
