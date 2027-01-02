package com.orbisaideveloper.astro;

import org.junit.Test;
import static org.junit.Assert.*;

public class OrbisReportExportTest {
    @Test public void allowsOnlyReportNamesAndMatchedMimeTypes() {
        assertTrue(OrbisReportExport.validName("Astro-Kundli-house-5"));
        assertFalse(OrbisReportExport.validName("../private"));
        assertFalse(OrbisReportExport.validName(null));
        assertTrue(OrbisReportExport.validFile("Astro-Kundli-transits.txt", "text/plain", "QQ=="));
        assertTrue(OrbisReportExport.validFile("Astro-Kundli-transits.xlsx",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "QQ=="));
        assertFalse(OrbisReportExport.validFile(null, "text/plain", "QQ=="));
        assertFalse(OrbisReportExport.validFile("Astro-Kundli-transits.txt", "text/plain", null));
        assertFalse(OrbisReportExport.validFile("Astro-Kundli-transits.txt", "text/plain", "a".repeat(4_000_001)));
        assertFalse(OrbisReportExport.validFile("Astro-Kundli-transits", "text/plain", "QQ=="));
        assertFalse(OrbisReportExport.validFile("../x.txt", "text/plain", "QQ=="));
        assertFalse(OrbisReportExport.validFile("Astro-Kundli-transits.xlsx", "text/plain", "QQ=="));
    }
}
