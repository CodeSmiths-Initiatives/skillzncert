/**
 * payment-due controller: students can only read their own records (see src/utils/student-records.ts)
 */

import { factories } from '@strapi/strapi';
import { studentRecordController } from '../../../utils/student-records';

export default factories.createCoreController('api::payment-due.payment-due', studentRecordController('api::payment-due.payment-due'));
