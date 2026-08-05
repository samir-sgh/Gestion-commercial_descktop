import { getPrintableAssetSrc } from '../../utils/print';

export default function PrintableDocumentHeader({ company, title, layout = 'standard', logoPosition = 'left', blocks }) {
  const logoSrc = getPrintableAssetSrc(company?.logo);
  const headerClassName = `invoice-print-header invoice-print-header--${layout} invoice-print-header--logo-${logoPosition}`;
  const showCompany = blocks?.company !== false;

  return (
    <header className={headerClassName}>
      {showCompany ? (
        <div className="invoice-print-company">
          {logoSrc ? (
            <img
              src={logoSrc}
              alt={company?.nom_entreprise || 'Logo société'}
              className="invoice-print-company-logo"
            />
          ) : (
            <h2>{company?.nom_entreprise || 'Société'}</h2>
          )}

          {company?.nom_entreprise && logoSrc && <h2>{company.nom_entreprise}</h2>}
          {company?.adresse && <p>{company.adresse}</p>}
          {company?.telephone && <p>Téléphone : {company.telephone}</p>}
          {company?.email_contact && <p>E-mail : {company.email_contact}</p>}
          {company?.ice && <p>ICE : {company.ice}</p>}
          {company?.rc && <p>RC : {company.rc}</p>}
          {company?.identifiant_fiscal && <p>IF : {company.identifiant_fiscal}</p>}
          {company?.patente && <p>Patente : {company.patente}</p>}
        </div>
      ) : <div className="invoice-print-company invoice-print-company--empty" />}

      <div className="invoice-print-title">
        <h1>{title}</h1>
        {company?.print_header_note && <p className="invoice-print-subtitle">{company.print_header_note}</p>}
      </div>
    </header>
  );
}
