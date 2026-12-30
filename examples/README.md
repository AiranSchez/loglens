# Synthetic log samples

These files are invented for testing LogLens, with documentation IP addresses and fictional services. No pharmacy data.

| File | Expected records | WARN | ERROR | Unknown | Notes |
| --- | ---: | ---: | ---: | ---: | --- |
| nginx-access.log | 4 | 1 | 1 | 0 | HTTP statuses inferred; offset retained |
| nginx-error.log | 2 | 0 | 1 | 0 | Local timestamps remain undated |
| java.log | 5 | 2 | 1 | 0 | Spring Boot and Log4j; two undated |
| pino.log | 4 | 1 | 1 | 0 | Default numeric levels and epoch milliseconds |
| kubernetes.log | 6 | 0 | 1 | 3 | stderr and fragmented lines are not error levels |
| interleaved-incidents.jsonl | 7 | 2 | 3 | 0 | Two linked operations, one unlinked error, one explicit recovery |

All are plain text files, so the auto import also exercises structured records embedded in text logs.
