import React from 'react';

interface CleanA4HeaderBoxesProps {
  leftTitle: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerAddress?: string;
  vehicleDetails: string[];
  advisorOrTech?: string;
  scopeLabel?: string;
  scopeValue?: string;
  refColumns: { header: string; value: string }[];
}

const CleanA4HeaderBoxes: React.FC<CleanA4HeaderBoxesProps> = ({
  leftTitle,
  customerName,
  customerPhone,
  customerEmail,
  customerAddress,
  vehicleDetails,
  advisorOrTech,
  scopeLabel = 'Scope',
  scopeValue,
  refColumns,
}) => {
  return (
    <>
      <div className="clean-a4-boxes-grid">
        <div className="clean-a4-info-box">
          <div className="clean-a4-info-box-header">{leftTitle}</div>
          <div className="clean-a4-info-box-body">
            <div className="clean-a4-party-name">{customerName || 'Walk-in Customer'}</div>
            {customerPhone && <div className="clean-a4-party-sub">Phone: {customerPhone}</div>}
            {customerEmail && <div className="clean-a4-party-sub">Email: {customerEmail}</div>}
            {customerAddress && <div className="clean-a4-party-sub">{customerAddress}</div>}
          </div>
        </div>

        <div className="clean-a4-info-box">
          <div className="clean-a4-info-box-header">VEHICLE &amp; SERVICE DETAILS:</div>
          <div className="clean-a4-info-box-body">
            {vehicleDetails.length > 0 ? (
              <div className="clean-a4-party-sub">
                <strong>Vehicle:</strong> {vehicleDetails.join(' · ')}
              </div>
            ) : (
              <div className="clean-a4-party-sub">Over The Counter / Workshop Service</div>
            )}
            {advisorOrTech && <div className="clean-a4-party-sub">{advisorOrTech}</div>}
            {scopeValue && (
              <div className="clean-a4-party-sub">
                <strong>{scopeLabel}:</strong> {scopeValue}
              </div>
            )}
          </div>
        </div>
      </div>

      <table className="clean-a4-ref-table">
        <thead>
          <tr>
            {refColumns.map((col, idx) => (
              <th key={idx} style={{ width: `${Math.floor(100 / Math.max(1, refColumns.length))}%` }}>
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            {refColumns.map((col, idx) => (
              <td key={idx}>{col.value}</td>
            ))}
          </tr>
        </tbody>
      </table>
    </>
  );
};

export default CleanA4HeaderBoxes;
