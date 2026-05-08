import { ValidationService } from './validation.service';

describe('ValidationService', () => {
  const service = new ValidationService();

  it('accepts valid contact rows', () => {
    const result = service.validateBatch([
      {
        rowNumber: 2,
        values: {
          Email: 'Example@Email.com',
          'First Name': 'Ada',
          Company: 'Analytical Engines',
        },
      },
    ]);

    expect(result.errors).toHaveLength(0);
    expect(result.summary.validRows).toBe(1);
    expect(result.valid[0]).toMatchObject({
      email: 'example@email.com',
      firstName: 'Ada',
      company: 'Analytical Engines',
    });
  });

  it('rejects rows without valid emails', () => {
    const result = service.validateBatch([
      {
        rowNumber: 4,
        values: {
          email: 'invalid',
        },
      },
    ]);

    expect(result.valid).toHaveLength(0);
    expect(result.errors[0].rowNumber).toBe(4);
    expect(result.errors[0].code).toBe('INVALID_EMAIL');
    expect(result.summary.invalidEmails).toBe(1);
  });

  it('uses the mapped email column and skips empty rows separately', () => {
    const result = service.validateBatch(
      [
        {
          rowNumber: 2,
          values: {
            'Project ID': 'P-001',
            'Email Id': 'team@example.edu',
          },
        },
        {
          rowNumber: 3,
          values: {
            'Project ID': '',
            'Email Id': '',
          },
        },
      ],
      {
        fieldMapping: {
          email: 'Email Id',
          external_id: 'Project ID',
        },
      },
    );

    expect(result.errors).toHaveLength(0);
    expect(result.valid).toHaveLength(1);
    expect(result.valid[0]).toMatchObject({
      email: 'team@example.edu',
      externalId: 'P-001',
    });
    expect(result.summary.emptyRowsSkipped).toBe(1);
  });

  it('tracks missing required email fields separately', () => {
    const result = service.validateBatch([
      {
        rowNumber: 7,
        values: {
          'First Name': 'Ada',
          Company: 'Analytical Engines',
        },
      },
    ]);

    expect(result.valid).toHaveLength(0);
    expect(result.errors[0]).toMatchObject({
      code: 'MISSING_REQUIRED_FIELD',
      fieldName: 'email',
    });
    expect(result.summary.missingRequiredFields).toBe(1);
  });
});
