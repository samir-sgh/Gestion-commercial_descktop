export default function PrintableDocumentFooter({ company, roleLabel = 'Coordonnées', contactLabel, contactValue, blocks, layout = 'standard' }) {
  return (
    <footer className={`invoice-print-footer invoice-print-footer--${layout}`}>
      <div>
        <strong>Siège social</strong>
        <p>{company?.nom_entreprise || 'Société'}</p>
        {company?.adresse && <p>{company.adresse}</p>}
        {company?.ice && <p>ICE : {company.ice}</p>}
      </div>
      {blocks?.client !== false && (
        <div>
          <strong>{roleLabel}</strong>
          {contactLabel && contactValue && <p>{contactLabel} : {contactValue}</p>}
          {company?.telephone && <p>Téléphone : {company.telephone}</p>}
          {company?.email_contact && <p>E-mail : {company.email_contact}</p>}
        </div>
      )}
      {blocks?.bank !== false && (
        <div>
          <strong>Détails bancaires</strong>
          {company?.bank_name && <p>{company.bank_name}</p>}
          {company?.bank_iban && <p>IBAN {company.bank_iban}</p>}
          {company?.bank_swift && <p>SWIFT/BIC {company.bank_swift}</p>}
        </div>
      )}
      {blocks?.footer !== false && company?.print_footer && <div className="invoice-print-footer-note">{company.print_footer}</div>}
    </footer>
  );
}
