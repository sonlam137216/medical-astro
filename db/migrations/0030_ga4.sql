-- GA4 is managed through Site details and published with the website.
alter table site_settings add column ga4_measurement_id text
  check (ga4_measurement_id is null or (substr(ga4_measurement_id, 1, 2) = 'G-'
    and length(ga4_measurement_id) between 3 and 22
    and substr(ga4_measurement_id, 3) not glob '*[^A-Z0-9]*'));

-- Preserve the previously hard-coded property for existing installations.
update site_settings set ga4_measurement_id = 'G-SPEN3SLJ27' where id = 1;
