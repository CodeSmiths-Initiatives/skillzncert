export type EnrollmentStatus = {
  exists: boolean;
  isPaymentDone: boolean;
  documentId?: string;
};

export interface EnrollmentData {
  id: number;
  documentId: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  address: string;
  state: string;
  country: string;
  preferredLanguage: string;
  currentEducationLevel?: string;
  yearOfStudy: string;
  previousCertification: string;
  universityAttending: string;
  hasNetacadAccount: boolean;
  netacadId?: string;
  preferredNetwork: string;
  numberForData: string;
  referralCode?: string;
  passport?: {
    url: string;
    name: string;
  };
  schoolIdCard?: {
    url: string;
    name: string;
  };
  isPaymentDone: boolean;
  batchName?: string;
  selectedPlan?: string;
  planName?: string;
  planAmount?: number;
  planDiscount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface EnrolleeData {
  id: number;
  documentId: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email?: string;
  isPaymentDone: boolean;
  batchName?: string;
  selectedPlan?: string;
  planName?: string;
  planAmount?: number;
  planDiscount?: number;
  createdAt: string;
  updatedAt: string;
  state: string;
  country: string;
  currentEducationLevel?: string;
  yearOfStudy: string;
  universityAttending?: string;
  previousCertification?: string;
  hasNetacadAccount?: boolean;
  netacadId?: string;
  preferredNetwork?: string;
  numberForData?: string;
  referralCode?: string;
  passport?: {
    url: string;
    name: string;
  };
  schoolIdCard?: {
    url: string;
    name: string;
  };
  user?: {
    id: number;
    username: string;
    email: string;
  };
}

interface EnrollmentCreateData {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  address: string;
  state: string;
  country: string;
  preferredLanguage: string;
  currentEducationLevel: string;
  yearOfStudy: string;
  previousCertification: string;
  universityAttending: string;
  hasNetacadAccount: boolean;
  netacadId: string;
  preferredNetwork: string;
  numberForData: string;
  passport: number;
  schoolIdCard: number;
  referralCode?: string;
}

export interface EnrollmentPagination {
  page: number;
  pageSize: number;
  pageCount: number;
  total: number;
}

export interface EnrollmentDashboardCounts {
  total: number;
  completed: number;
  inProgress: number;
  activeBatches: number;
}

export interface PaginatedEnrollmentsResponse {
  data: EnrolleeData[];
  pagination: EnrollmentPagination;
  counts: EnrollmentDashboardCounts;
}

export interface FetchEnrollmentsParams {
  page?: number;
  pageSize?: number;
  search?: string;
  batch?: string;
  paymentStatus?: "all" | "paid" | "pending";
}

const DEFAULT_PAGE = 1;
const DEFAULT_PAGE_SIZE = 10;
const STUDENTS_PER_BATCH = 20;

const emptyPagination: EnrollmentPagination = {
  page: DEFAULT_PAGE,
  pageSize: DEFAULT_PAGE_SIZE,
  pageCount: 0,
  total: 0,
};

const emptyCounts: EnrollmentDashboardCounts = {
  total: 0,
  completed: 0,
  inProgress: 0,
  activeBatches: 0,
};

function mapEnrollment(enrollment: any): EnrolleeData {
  return {
    id: enrollment.id,
    documentId: enrollment.documentId,
    firstName: enrollment.firstName || "",
    lastName: enrollment.lastName || "",
    phoneNumber: enrollment.phoneNumber || "",
    email: enrollment.user?.email || "",
    isPaymentDone: Boolean(enrollment.isPaymentDone),
    batchName: enrollment.batchName || undefined,
    selectedPlan: enrollment.selectedPlan || undefined,
    planName: enrollment.planName || undefined,
    planAmount: enrollment.planAmount || undefined,
    planDiscount: enrollment.planDiscount || undefined,
    createdAt: enrollment.createdAt,
    updatedAt: enrollment.updatedAt,
    state: enrollment.state || "",
    country: enrollment.country || "",
    currentEducationLevel: enrollment.currentEducationLevel || "",
    yearOfStudy: String(enrollment.yearOfStudy || ""),
    universityAttending: enrollment.universityAttending || "",
    previousCertification: enrollment.previousCertification || "",
    hasNetacadAccount: Boolean(enrollment.hasNetacadAccount),
    netacadId: enrollment.netacadId || "",
    preferredNetwork: enrollment.preferredNetwork || "",
    numberForData: enrollment.numberForData || "",
    referralCode: enrollment.referralCode || "",
    passport: enrollment.passport
      ? {
          url: enrollment.passport.url,
          name: enrollment.passport.name,
        }
      : undefined,
    schoolIdCard: enrollment.schoolIdCard
      ? {
          url: enrollment.schoolIdCard.url,
          name: enrollment.schoolIdCard.name,
        }
      : undefined,
    user: enrollment.user
      ? {
          id: enrollment.user.id,
          username: enrollment.user.username,
          email: enrollment.user.email,
        }
      : undefined,
  };
}

function buildEnrollmentQuery(params: FetchEnrollmentsParams): string {
  const {
    page = DEFAULT_PAGE,
    pageSize = DEFAULT_PAGE_SIZE,
    search = "",
    batch = "all",
    paymentStatus = "all",
  } = params;

  const query = new URLSearchParams();

  query.set("populate", "*");
  query.set("sort", "createdAt:desc");
  query.set("pagination[page]", String(page));
  query.set("pagination[pageSize]", String(pageSize));

  if (paymentStatus === "paid") {
    query.set("filters[isPaymentDone][$eq]", "true");
  }

  if (paymentStatus === "pending") {
    query.set("filters[isPaymentDone][$eq]", "false");
  }

  if (batch === "unassigned") {
    query.set("filters[batchName][$null]", "true");
  } else if (batch !== "all") {
    query.set("filters[batchName][$eq]", batch);
  }

  const cleanedSearch = search.trim();

  if (cleanedSearch) {
    query.set("filters[$or][0][firstName][$containsi]", cleanedSearch);
    query.set("filters[$or][1][lastName][$containsi]", cleanedSearch);
    query.set("filters[$or][2][phoneNumber][$containsi]", cleanedSearch);
    query.set("filters[$or][3][user][email][$containsi]", cleanedSearch);
  }

  return query.toString();
}

export async function fetchEnrollmentByUser(
  userId: number,
  token: string,
): Promise<EnrollmentStatus> {
  try {
    const res = await fetch(
      `${process.env.STRAPI_URL}/api/enrollments?filters[user][id][$eq]=${userId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );

    if (!res.ok) {
      console.warn(`Fetch enrollment failed: ${res.status}`);
      return { exists: false, isPaymentDone: false };
    }

    const json = await res.json();
    const enrollment = json?.data?.[0];

    if (!enrollment) {
      return { exists: false, isPaymentDone: false };
    }

    return {
      exists: true,
      isPaymentDone: enrollment.isPaymentDone,
      documentId: enrollment.documentId,
    };
  } catch (error) {
    console.error("Error fetching enrollment:", error);
    return { exists: false, isPaymentDone: false };
  }
}

export async function submitEnrollment(formData: FormData, token: string) {
  if (!token) {
    return { success: false, message: "Unauthorized" };
  }

  try {
    // Step 1: Upload passport file to get its ID
    const passportFile = formData.get("files.passport") as File;
    const schoolIdFile = formData.get("files.schoolIdCard") as File;

    if (!passportFile || !schoolIdFile) {
      return { success: false, message: "Missing required files" };
    }

    // Upload passport
    const passportFormData = new FormData();
    passportFormData.append("files", passportFile, passportFile.name);

    const passportRes = await fetch(`${process.env.STRAPI_URL}/api/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: passportFormData,
    });

    if (!passportRes.ok) {
      return { success: false, message: "Failed to upload passport" };
    }

    const passportUploaded = await passportRes.json();
    const passportId = passportUploaded[0]?.id;

    // Upload school ID card
    const schoolIdFormData = new FormData();
    schoolIdFormData.append("files", schoolIdFile, schoolIdFile.name);

    const schoolIdRes = await fetch(`${process.env.STRAPI_URL}/api/upload`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: schoolIdFormData,
    });

    if (!schoolIdRes.ok) {
      return { success: false, message: "Failed to upload school ID card" };
    }

    const schoolIdUploaded = await schoolIdRes.json();
    const schoolIdCardId = schoolIdUploaded[0]?.id;

    // Step 2: Create enrollment entry with file IDs
    const enrollmentData: EnrollmentCreateData = {
      firstName: formData.get("data[firstName]") as string,
      lastName: formData.get("data[lastName]") as string,
      phoneNumber: formData.get("data[phoneNumber]") as string,
      address: formData.get("data[address]") as string,
      state: formData.get("data[state]") as string,
      country: formData.get("data[country]") as string,
      preferredLanguage: formData.get("data[preferredLanguage]") as string,
      currentEducationLevel: formData.get("data[currentEducationLevel]") as string,
      yearOfStudy: formData.get("data[yearOfStudy]") as string,
      previousCertification: formData.get(
        "data[previousCertification]",
      ) as string,
      universityAttending: formData.get("data[universityAttending]") as string,
      hasNetacadAccount: formData.get("data[hasNetacadAccount]") === "true",
      netacadId: formData.get("data[netacadId]") as string,
      preferredNetwork: formData.get("data[preferredNetwork]") as string,
      numberForData: formData.get("data[numberForData]") as string,
      passport: passportId,
      schoolIdCard: schoolIdCardId,
      referralCode: (formData.get("data[referralCode]") as string) || undefined,
    };

    // New-feature fields (only present when NEXT_PUBLIC_ENABLE_NEW_FEATURES=true; see
    // BACKEND_TODO.md). With the flag off none of these keys are in formData, so the
    // payload below is unchanged.
    const extra: Record<string, unknown> = {};
    for (const key of ["highestQualification", "classMode", "preferredTime", "preferredDays", "preferredStartDate", "dateOfBirth"]) {
      const value = formData.get(`data[${key}]`);
      if (typeof value === "string" && value !== "") {
        extra[key] = key === "preferredDays" ? value.split(",") : value;
      }
    }
    const placementLetter = formData.get("files.placementLetter");
    if (placementLetter instanceof File && placementLetter.size > 0) {
      const letterForm = new FormData();
      letterForm.append("files", placementLetter, placementLetter.name);
      const letterRes = await fetch(`${process.env.STRAPI_URL}/api/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: letterForm,
      });
      if (!letterRes.ok) {
        return { success: false, message: "Failed to upload placement letter" };
      }
      extra.placementLetter = (await letterRes.json())[0]?.id;
    }
    if (Object.keys(extra).length) Object.assign(enrollmentData, extra);

    // Submit enrollment
    const res = await fetch(`${process.env.STRAPI_URL}/api/enrollments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ data: enrollmentData }),
    });

    const json = await res.json();

    if (!res.ok) {
      return {
        success: false,
        message: json?.error?.message || "Enrollment failed",
        details: json?.error?.details,
      };
    }

    return { success: true };
  } catch (error) {
    console.error("Enrollment submission error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Enrollment failed",
    };
  }
}

export async function updateEnrollmentPayment(
  documentId: string,
  isPaymentDone: boolean,
  token: string,
  batchName?: string,
) {
  try {
    const updateData: any = {
      isPaymentDone,
    };

    // Add batch name if provided
    if (batchName) {
      updateData.batchName = batchName;
    }

    const res = await fetch(
      `${process.env.STRAPI_URL}/api/enrollments/${documentId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          data: updateData,
        }),
        cache: "no-store",
      },
    );

    const json = await res.json();

    if (!res.ok) {
      console.error("Update payment failed:", json?.error?.message);
      return {
        success: false,
        message: json?.error?.message || "Failed to update payment status",
      };
    }

    return { success: true, data: json.data };
  } catch (error) {
    console.error("Payment update error:", error);
    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Failed to update payment status",
    };
  }
}

export async function getEnrollmentStatus(userId: number, token: string) {
  try {
    const res = await fetch(
      `${process.env.STRAPI_URL}/api/enrollments?filters[user][id][$eq]=${userId}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );

    if (!res.ok) {
      console.warn(`Failed to fetch enrollment: ${res.status}`);
      return {
        exists: false,
        isPaymentDone: false,
        documentId: null,
      };
    }

    const json = await res.json();
    const enrollment = json?.data?.[0];

    if (!enrollment) {
      return {
        exists: false,
        isPaymentDone: false,
        documentId: null,
      };
    }

    return {
      exists: true,
      isPaymentDone: enrollment.isPaymentDone,
      documentId: enrollment.documentId,
    };
  } catch (error) {
    console.error("Error fetching enrollment status:", error);
    return {
      exists: false,
      isPaymentDone: false,
      documentId: null,
    };
  }
}

export async function getEnrollmentData(
  userId: number,
  token: string,
): Promise<EnrollmentData | null> {
  try {
    const res = await fetch(
      `${process.env.STRAPI_URL}/api/enrollments?filters[user][id][$eq]=${userId}&populate=*`,
      {
        headers: { Authorization: `Bearer ${token}` },
        cache: "no-store",
      },
    );

    if (!res.ok) {
      console.warn(`Failed to fetch enrollment data: ${res.status}`);
      return null;
    }

    const json = await res.json();
    const enrollment = json?.data?.[0];

    if (!enrollment) {
      return null;
    }

    return {
      id: enrollment.id,
      documentId: enrollment.documentId,
      firstName: enrollment.firstName || "",
      lastName: enrollment.lastName || "",
      phoneNumber: enrollment.phoneNumber || "",
      address: enrollment.address || "",
      state: enrollment.state || "",
      country: enrollment.country || "",
      preferredLanguage: enrollment.preferredLanguage || "",
      currentEducationLevel: enrollment.currentEducationLevel || "",
      yearOfStudy: enrollment.yearOfStudy || "",
      previousCertification: enrollment.previousCertification || "",
      universityAttending: enrollment.universityAttending || "",
      hasNetacadAccount: enrollment.hasNetacadAccount || false,
      netacadId: enrollment.netacadId || "",
      preferredNetwork: enrollment.preferredNetwork || "",
      numberForData: enrollment.numberForData || "",
      referralCode: enrollment.referralCode || "",
      passport: enrollment.passport
        ? {
            url: `${enrollment.passport.url}`,
            name: enrollment.passport.name,
          }
        : undefined,
      schoolIdCard: enrollment.schoolIdCard
        ? {
            url: `${enrollment.schoolIdCard.url}`,
            name: enrollment.schoolIdCard.name,
          }
        : undefined,
      isPaymentDone: enrollment.isPaymentDone || false,
      batchName: enrollment.batchName || undefined,
      selectedPlan: enrollment.selectedPlan || undefined,
      planName: enrollment.planName || undefined,
      planAmount: enrollment.planAmount || undefined,
      planDiscount: enrollment.planDiscount || undefined,
      createdAt: enrollment.createdAt,
      updatedAt: enrollment.updatedAt,
    };
  } catch (error) {
    console.error("Error fetching enrollment data:", error);
    return null;
  }
}

export async function updateEnrollmentData(
  documentId: string,
  formData: FormData,
  token: string,
) {
  try {
    const updateData: any = {};

    // Extract text fields from FormData
    const textFields = [
      "firstName",
      "lastName",
      "phoneNumber",
      "address",
      "state",
      "country",
      "preferredLanguage",
      "currentEducationLevel",
      "yearOfStudy",
      "previousCertification",
      "universityAttending",
      "netacadId",
      "preferredNetwork",
      "numberForData",
      "referralCode",
    ];

    textFields.forEach((field) => {
      const value = formData.get(`data[${field}]`);
      if (value !== null) {
        updateData[field] = value as string;
      }
    });

    // Handle hasNetacadAccount
    const hasNetacadAccount = formData.get("data[hasNetacadAccount]");
    if (hasNetacadAccount !== null) {
      updateData.hasNetacadAccount = hasNetacadAccount === "true";
    }

    // Step 1: Upload new files if provided
    const passportFile = formData.get("files.passport") as File | null;
    const schoolIdFile = formData.get("files.schoolIdCard") as File | null;

    console.log("Passport file:", passportFile, "Size:", passportFile?.size);
    console.log("School ID file:", schoolIdFile, "Size:", schoolIdFile?.size);

    // Upload passport if new file provided
    if (passportFile && passportFile instanceof File && passportFile.size > 0) {
      console.log("Uploading passport...");
      const passportFormData = new FormData();
      passportFormData.append("files", passportFile, passportFile.name);

      const passportRes = await fetch(`${process.env.STRAPI_URL}/api/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: passportFormData,
      });

      console.log("Passport upload response:", passportRes.status);

      if (passportRes.ok) {
        const passportUploaded = await passportRes.json();
        updateData.passport = passportUploaded[0]?.id;
        console.log("Passport uploaded, ID:", updateData.passport);
      }
    }

    // Upload school ID card if new file provided
    if (schoolIdFile && schoolIdFile instanceof File && schoolIdFile.size > 0) {
      console.log("Uploading school ID...");
      const schoolIdFormData = new FormData();
      schoolIdFormData.append("files", schoolIdFile, schoolIdFile.name);

      const schoolIdRes = await fetch(`${process.env.STRAPI_URL}/api/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: schoolIdFormData,
      });

      console.log("School ID upload response:", schoolIdRes.status);

      if (schoolIdRes.ok) {
        const schoolIdUploaded = await schoolIdRes.json();
        updateData.schoolIdCard = schoolIdUploaded[0]?.id;
        console.log("School ID uploaded, ID:", updateData.schoolIdCard);
      }
    }

    // Step 2: Update enrollment with file IDs
    const res = await fetch(
      `${process.env.STRAPI_URL}/api/enrollments/${documentId}`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ data: updateData }),
        cache: "no-store",
      },
    );

    const json = await res.json();

    if (!res.ok) {
      return {
        success: false,
        message: json?.error?.message || "Update failed",
        details: json?.error?.details,
      };
    }

    return { success: true, data: json.data };
  } catch (error) {
    console.error("Enrollment update error:", error);
    return {
      success: false,
      message: error instanceof Error ? error.message : "Update failed",
    };
  }
}

async function fetchEnrollmentCount(
  token: string,
  filterQuery = "",
): Promise<number> {
  const query = new URLSearchParams();

  query.set("pagination[page]", "1");
  query.set("pagination[pageSize]", "1");

  const url = filterQuery
    ? `${process.env.STRAPI_URL}/api/enrollments?${filterQuery}&${query.toString()}`
    : `${process.env.STRAPI_URL}/api/enrollments?${query.toString()}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
    cache: "no-store",
  });

  if (!res.ok) {
    const errorText = await res.text();
    console.warn("Failed to fetch enrollment count:", res.status, errorText);
    return 0;
  }

  const json = await res.json();

  return json?.meta?.pagination?.total ?? 0;
}

export async function fetchEnrollmentDashboardCounts(
  token: string,
): Promise<EnrollmentDashboardCounts> {
  const [total, completed, inProgress] = await Promise.all([
    fetchEnrollmentCount(token),
    fetchEnrollmentCount(token, "filters[isPaymentDone][$eq]=true"),
    fetchEnrollmentCount(token, "filters[isPaymentDone][$eq]=false"),
  ]);

  return {
    total,
    completed,
    inProgress,
    activeBatches: Math.ceil(total / STUDENTS_PER_BATCH),
  };
}

export async function fetchPaginatedEnrollments(
  token: string,
  params: FetchEnrollmentsParams = {},
): Promise<PaginatedEnrollmentsResponse> {
  try {
    const query = buildEnrollmentQuery(params);

    const [enrollmentRes, counts] = await Promise.all([
      fetch(`${process.env.STRAPI_URL}/api/enrollments?${query}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      }),
      fetchEnrollmentDashboardCounts(token),
    ]);

    if (!enrollmentRes.ok) {
      const errorText = await enrollmentRes.text();
      console.warn("Strapi API Error:", enrollmentRes.status, errorText);

      return {
        data: [],
        pagination: {
          ...emptyPagination,
          page: params.page ?? DEFAULT_PAGE,
          pageSize: params.pageSize ?? DEFAULT_PAGE_SIZE,
        },
        counts,
      };
    }

    const json = await enrollmentRes.json();

    return {
      data: (json?.data || []).map(mapEnrollment),
      pagination: {
        page: json?.meta?.pagination?.page ?? params.page ?? DEFAULT_PAGE,
        pageSize:
          json?.meta?.pagination?.pageSize ??
          params.pageSize ??
          DEFAULT_PAGE_SIZE,
        pageCount: json?.meta?.pagination?.pageCount ?? 0,
        total: json?.meta?.pagination?.total ?? 0,
      },
      counts,
    };
  } catch (error) {
    console.error("Error fetching paginated enrollments:", error);

    return {
      data: [],
      pagination: {
        ...emptyPagination,
        page: params.page ?? DEFAULT_PAGE,
        pageSize: params.pageSize ?? DEFAULT_PAGE_SIZE,
      },
      counts: emptyCounts,
    };
  }
}

export async function fetchAllEnrollments(
  token: string,
): Promise<EnrolleeData[]> {
  try {
    const res = await fetch(
      `${process.env.STRAPI_URL}/api/enrollments?populate=*&sort=createdAt:desc`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
        cache: "no-store",
      },
    );

    if (!res.ok) {
      const errorText = await res.text();
      console.warn("Strapi API Error:", res.status, errorText);
      return [];
    }

    const json = await res.json();
    const enrollments = json?.data || [];

    const totalEnrollments = json?.meta?.pagination?.total ?? 0;

    return enrollments.map((enrollment: any) => ({
      id: enrollment.id,
      documentId: enrollment.documentId,
      firstName: enrollment.firstName || "",
      lastName: enrollment.lastName || "",
      phoneNumber: enrollment.phoneNumber || "",
      email: enrollment.user?.email || "",
      isPaymentDone: enrollment.isPaymentDone || false,
      batchName: enrollment.batchName || undefined,
      selectedPlan: enrollment.selectedPlan || undefined,
      planName: enrollment.planName || undefined,
      planAmount: enrollment.planAmount || undefined,
      planDiscount: enrollment.planDiscount || undefined,
      createdAt: enrollment.createdAt,
      updatedAt: enrollment.updatedAt,
      state: enrollment.state || "",
      country: enrollment.country || "",
      currentEducationLevel: enrollment.currentEducationLevel || "",
      yearOfStudy: enrollment.yearOfStudy || "",
      universityAttending: enrollment.universityAttending || "",
      previousCertification: enrollment.previousCertification || "",
      hasNetacadAccount: enrollment.hasNetacadAccount || false,
      netacadId: enrollment.netacadId || "",
      preferredNetwork: enrollment.preferredNetwork || "",
      numberForData: enrollment.numberForData || "",
      referralCode: enrollment.referralCode || "",
      passport: enrollment.passport
        ? {
            url: `${enrollment.passport.url}`,
            name: enrollment.passport.name,
          }
        : undefined,
      schoolIdCard: enrollment.schoolIdCard
        ? {
            url: `${enrollment.schoolIdCard.url}`,
            name: enrollment.schoolIdCard.name,
          }
        : undefined,
      user: enrollment.user
        ? {
            id: enrollment.user.id,
            username: enrollment.user.username,
            email: enrollment.user.email,
          }
        : undefined,
      totalEnrollments, // Include total count for potential pagination use
    }));
  } catch (error) {
    console.error("Error fetching enrollments:", error);
    return [];
  }
}
