import React from 'react';
import { useTranslation } from 'react-i18next';
import styles from './enlargeable-image.scss';

type EnlargeableImageProps = React.ImgHTMLAttributes<HTMLImageElement> & { src: string; alt: string };

/**
 * An image that opens at full size in a new tab, for details such as a screenshot's that are too small to read in the
 * page. A decorative image, with an empty alt text, opens on a click only, and keyboard and screen reader users skip
 * it as they skip the image.
 */
const EnlargeableImage: React.FC<EnlargeableImageProps> = ({ src, alt, ...imageProps }) => {
  const { t, i18n } = useTranslation();
  const isDecorative = !alt;

  return (
    <a
      href={src}
      target="_blank"
      rel="noopener noreferrer"
      className={styles.link}
      tabIndex={isDecorative ? -1 : undefined}
      aria-hidden={isDecorative || undefined}
    >
      <img src={src} alt={alt} {...imageProps} />
      {!isDecorative && (
        <span className="cds--visually-hidden" lang={i18n.language} dir={i18n.dir()}>
          {t('opensFullSizeInNewTab', '(opens full size in a new tab)')}
        </span>
      )}
    </a>
  );
};

export default EnlargeableImage;
